from __future__ import annotations

import logging
from contextlib import contextmanager
from datetime import date
from typing import Annotated, Generator
from uuid import UUID

from fastapi import APIRouter, Depends, File, Query, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.audit import hooks as audit
from app.auth.dependencies import get_current_user
from app.core.csrf import verify_csrf
from app.core.errors import AppError
from app.datasources.repository import DatasourceRepository
from app.datasources.sqlserver import SqlServerConnectionConfig, build_connection_string
from app.db.context import set_app_context
from app.db.session import get_db
from app.debt_plans import datasets as ds_lookup
from app.debt_plans import excel as ds_excel
from app.debt_plans import service as ds_service
from app.debt_plans import storage as ds_storage
from app.debt_plans.models import DebtPlan, DebtPlanAttachment
from app.debt_plans.schemas import (
    AttachmentOut,
    DebtPlanCreate,
    DebtPlanListResponse,
    DebtPlanOut,
    DebtPlanSummary,
    DebtPlanUpdate,
    DuplicateRequest,
    DuplicateResult,
    ImportResult,
    ImportRowError,
    LookupItem,
    PaymentIn,
    PaymentOut,
)
from app.rbac.service import RbacService
from app.security.secrets import StoredSecret, get_secret_provider
from app.users.models import User

logger = logging.getLogger(__name__)

router = APIRouter(tags=["debt-plans"])

_VIEW_PERM = "debt.plans.view"
_WRITE_PERM = "debt.plans.write"


# ── Dependencies (copied from marketing pattern) ──────────────────────────────

def _get_tid(
    tenant_id: Annotated[UUID | None, Query()] = None,
    actor: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UUID:
    if actor.tenant_id is not None:
        return actor.tenant_id
    if actor.is_internal_admin and tenant_id is not None:
        set_app_context(db, user_id=actor.id, tenant_id=tenant_id, is_internal_admin=True)
        return tenant_id
    raise AppError("Tenant context required", status_code=400, code="tenant_context_required")


def _check(db: Session, actor: User, perm: str) -> None:
    if not RbacService(db).has_permission(actor, perm):
        raise AppError("Forbidden", status_code=403, code="forbidden")


@contextmanager
def _get_conn(db: Session, tid: UUID) -> Generator:
    repo = DatasourceRepository(db)
    active = [d for d in repo.list_for_tenant(tid) if d.is_active]
    if not active:
        raise AppError(
            "No active datasource configured",
            status_code=502,
            code="datasource_not_configured",
        )
    ds = active[0]
    password = ""
    if not ds.use_windows_auth:
        password = get_secret_provider().reveal(
            StoredSecret(secret_ref=ds.secret_ref, encrypted_payload=ds.encrypted_payload)
        )
    config = SqlServerConnectionConfig(
        server_host=ds.server_host,
        port=ds.port,
        instance_name=ds.instance_name,
        database_name=ds.database_name,
        username=ds.username,
        password=password,
        use_windows_auth=ds.use_windows_auth,
        encrypt_connection=ds.encrypt_connection,
        trust_server_certificate=ds.trust_server_certificate,
    )
    import pyodbc
    try:
        conn = pyodbc.connect(build_connection_string(config), timeout=10)
    except AppError:
        raise
    except Exception:
        raise AppError(
            "SQL Server connection failed",
            status_code=502,
            code="datasource_connection_failed",
        ) from None
    try:
        yield conn
    finally:
        conn.close()


# ── Output helpers ────────────────────────────────────────────────────────────

def _to_out(db: Session, plan: DebtPlan) -> DebtPlanOut:
    full = ds_service.load_full(db, plan)
    out = DebtPlanOut.model_validate(plan)
    out.remaining = full["remaining"]
    out.payments = [PaymentOut.model_validate(p) for p in full["payments"]]
    out.attachments = [AttachmentOut.model_validate(a) for a in full["attachments"]]
    return out


# ── Plans CRUD ────────────────────────────────────────────────────────────────

@router.get("/plans", response_model=DebtPlanListResponse)
def list_plans(
    plan_type: str = Query("all"),
    status: str = Query("all"),
    account_object_id: str | None = Query(None),
    expense_item_id: str | None = Query(None),
    issue_date_from: date | None = Query(None),
    issue_date_to: date | None = Query(None),
    due_date_from: date | None = Query(None),
    due_date_to: date | None = Query(None),
    q: str | None = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=500),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> DebtPlanListResponse:
    _check(db, actor, _VIEW_PERM)
    rows, total = ds_service.list_plans(
        db,
        tid,
        plan_type=plan_type,
        status=status,
        account_object_id=account_object_id,
        expense_item_id=expense_item_id,
        issue_date_from=issue_date_from,
        issue_date_to=issue_date_to,
        due_date_from=due_date_from,
        due_date_to=due_date_to,
        q=q,
        page=page,
        page_size=page_size,
    )
    return DebtPlanListResponse(
        items=[_to_out(db, p) for p in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/plans/summary", response_model=DebtPlanSummary)
def get_summary(
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> DebtPlanSummary:
    _check(db, actor, _VIEW_PERM)
    return DebtPlanSummary(**ds_service.summary(db, tid))


@router.post("/plans", response_model=DebtPlanOut, status_code=201, dependencies=[Depends(verify_csrf)])
def create_plan(
    body: DebtPlanCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> DebtPlanOut:
    _check(db, actor, _WRITE_PERM)
    plan = ds_service.create_plan(db, tid, actor.id, body)
    audit.debt_plan_created(
        db, tenant_id=tid, actor_user_id=actor.id, target_id=plan.id,
        plan_type=plan.plan_type, amount_vnd=str(plan.amount_vnd),
    )
    out = _to_out(db, plan)
    db.commit()
    return out


@router.put("/plans/{plan_id}", response_model=DebtPlanOut, dependencies=[Depends(verify_csrf)])
def update_plan(
    plan_id: UUID,
    body: DebtPlanUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> DebtPlanOut:
    _check(db, actor, _WRITE_PERM)
    plan = ds_service.update_plan(db, tid, actor.id, plan_id, body)
    audit.debt_plan_updated(
        db, tenant_id=tid, actor_user_id=actor.id, target_id=plan.id,
        changed=list(body.model_dump(exclude_unset=True).keys()),
    )
    out = _to_out(db, plan)
    db.commit()
    return out


@router.delete("/plans/{plan_id}", status_code=204, dependencies=[Depends(verify_csrf)])
def delete_plan(
    plan_id: UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> None:
    _check(db, actor, _WRITE_PERM)
    # Collect attachment paths first so we can delete the files after commit
    paths = [
        a.storage_path for a in db.scalars(
            select(DebtPlanAttachment).where(
                DebtPlanAttachment.plan_id == str(plan_id),
                DebtPlanAttachment.tenant_id == str(tid),
            )
        ).all()
    ]
    ds_service.delete_plan(db, tid, plan_id)
    audit.debt_plan_deleted(db, tenant_id=tid, actor_user_id=actor.id, target_id=plan_id)
    db.commit()
    for p in paths:
        ds_storage.delete_file(p)


@router.post("/plans/duplicate", response_model=DuplicateResult, dependencies=[Depends(verify_csrf)])
def duplicate_plans(
    body: DuplicateRequest,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> DuplicateResult:
    _check(db, actor, _WRITE_PERM)
    cloned = ds_service.duplicate_plans(db, tid, actor.id, body.ids)
    audit.debt_plan_duplicated(
        db, tenant_id=tid, actor_user_id=actor.id, count=len(cloned),
    )
    result = DuplicateResult(created=len(cloned), ids=[UUID(str(c.id)) for c in cloned])
    db.commit()
    return result


# ── Payments ──────────────────────────────────────────────────────────────────

@router.post(
    "/plans/{plan_id}/payments",
    response_model=PaymentOut,
    status_code=201,
    dependencies=[Depends(verify_csrf)],
)
def add_payment(
    plan_id: UUID,
    body: PaymentIn,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> PaymentOut:
    _check(db, actor, _WRITE_PERM)
    pay = ds_service.add_payment(
        db, tid, actor.id, plan_id,
        body.payment_date, body.amount, body.method, body.account, body.note,
    )
    audit.debt_plan_payment_recorded(
        db, tenant_id=tid, actor_user_id=actor.id, target_id=pay.id,
        plan_id=plan_id, amount=str(body.amount),
    )
    out = PaymentOut.model_validate(pay)
    db.commit()
    return out


@router.delete("/plans/payments/{payment_id}", status_code=204, dependencies=[Depends(verify_csrf)])
def delete_payment(
    payment_id: UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> None:
    _check(db, actor, _WRITE_PERM)
    plan_id = ds_service.delete_payment(db, tid, payment_id)
    audit.debt_plan_payment_deleted(
        db, tenant_id=tid, actor_user_id=actor.id, target_id=payment_id, plan_id=plan_id,
    )
    db.commit()


# ── Attachments ───────────────────────────────────────────────────────────────

@router.post(
    "/plans/{plan_id}/attachments",
    response_model=AttachmentOut,
    status_code=201,
    dependencies=[Depends(verify_csrf)],
)
async def upload_attachment(
    plan_id: UUID,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> AttachmentOut:
    _check(db, actor, _WRITE_PERM)
    plan = ds_service._plan_or_404(db, plan_id, tid)
    content = await file.read()
    filename = file.filename or "file"
    ds_storage.validate_upload(filename, content, file.content_type)
    storage_path = ds_storage.save_file(tid, plan_id, filename, content)
    att = DebtPlanAttachment(
        tenant_id=str(tid),
        plan_id=str(plan.id),
        filename=filename,
        storage_path=storage_path,
        mime_type=file.content_type,
        size_bytes=len(content),
        uploaded_by=str(actor.id),
    )
    db.add(att)
    db.flush()
    audit.debt_plan_attachment_uploaded(
        db, tenant_id=tid, actor_user_id=actor.id, target_id=att.id,
        plan_id=plan_id, filename=filename, size_bytes=len(content),
    )
    out = AttachmentOut.model_validate(att)
    db.commit()
    return out


@router.get("/plans/attachments/{attachment_id}/download")
def download_attachment(
    attachment_id: UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> FileResponse:
    _check(db, actor, _VIEW_PERM)
    att = db.scalar(
        select(DebtPlanAttachment).where(
            DebtPlanAttachment.id == str(attachment_id),
            DebtPlanAttachment.tenant_id == str(tid),
        )
    )
    if not att:
        raise AppError("Attachment not found", status_code=404, code="not_found")
    path = ds_storage.resolve_path(att.storage_path)
    if not path.exists():
        raise AppError("File missing on storage", status_code=410, code="file_missing")
    return FileResponse(path, filename=att.filename, media_type=att.mime_type or "application/octet-stream")


@router.delete(
    "/plans/attachments/{attachment_id}",
    status_code=204,
    dependencies=[Depends(verify_csrf)],
)
def delete_attachment(
    attachment_id: UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> None:
    _check(db, actor, _WRITE_PERM)
    att = db.scalar(
        select(DebtPlanAttachment).where(
            DebtPlanAttachment.id == str(attachment_id),
            DebtPlanAttachment.tenant_id == str(tid),
        )
    )
    if not att:
        raise AppError("Attachment not found", status_code=404, code="not_found")
    path = att.storage_path
    plan_id = UUID(str(att.plan_id))
    db.delete(att)
    audit.debt_plan_attachment_deleted(
        db, tenant_id=tid, actor_user_id=actor.id, target_id=attachment_id, plan_id=plan_id,
    )
    db.commit()
    ds_storage.delete_file(path)


# ── Excel import ──────────────────────────────────────────────────────────────

@router.post("/plans/import-excel", response_model=ImportResult, dependencies=[Depends(verify_csrf)])
async def import_excel(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> ImportResult:
    _check(db, actor, _WRITE_PERM)
    content = await file.read()
    rows, errors = ds_excel.parse_excel(content)

    # Resolve account_object_code → ID via SQL Server lookup (one query, then map)
    by_code: dict[str, dict] = {}
    if rows:
        try:
            with _get_conn(db, tid) as conn:
                all_objs = ds_lookup.fetch_account_objects(conn, role="all", limit=5000)
        except AppError:
            all_objs = []
        by_code = {(o.get("code") or "").upper(): o for o in all_objs}

    created = 0
    out_errors = [ImportRowError(row=e["row"], message=e["message"]) for e in errors]
    for idx, raw in enumerate(rows, start=2):  # row numbers approx; errors already absolute
        code = (raw.get("account_object_code") or "").upper()
        obj = by_code.get(code)
        if not obj:
            out_errors.append(ImportRowError(row=idx, message=f"Mã đối tượng '{code}' không tồn tại trên SQL Server"))
            continue
        body = DebtPlanCreate(
            plan_type=raw["plan_type"],
            account_object_id=obj["id"],
            account_object_code=obj.get("code"),
            account_object_name=obj.get("name") or raw.get("account_object_name"),
            expense_item_code=raw.get("expense_item_code"),
            description=raw["description"],
            ref_code=raw.get("ref_code"),
            currency=raw.get("currency") or "VND",
            amount_original=raw["amount_original"],
            exchange_rate=raw["exchange_rate"],
            issue_date=raw["issue_date"],
            due_date=raw["due_date"],
            note=raw.get("note"),
        )
        ds_service.create_plan(db, tid, actor.id, body)
        created += 1

    audit.debt_plan_imported(
        db, tenant_id=tid, actor_user_id=actor.id, count=created, errors=len(out_errors),
    )
    db.commit()
    return ImportResult(created=created, errors=out_errors)


# ── SQL Server lookups ────────────────────────────────────────────────────────

@router.get("/plans/lookups/account-objects", response_model=list[LookupItem])
def lookup_account_objects(
    role: str = Query("all"),
    q: str | None = Query(None),
    limit: int = Query(200, ge=1, le=2000),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[LookupItem]:
    _check(db, actor, _VIEW_PERM)
    with _get_conn(db, tid) as conn:
        try:
            items = ds_lookup.fetch_account_objects(conn, role=role, q=q, limit=limit)
        except AppError:
            raise
        except Exception as exc:
            detail = str(exc).split("\n")[0][:300]
            logger.error("fetch_account_objects failed: %s", detail)
            raise AppError(
                f"Truy vấn AccountObject thất bại: {detail}",
                status_code=502,
                code="datasource_query_failed",
            ) from None
    return [LookupItem(**i) for i in items]


@router.get("/plans/lookups/expense-items", response_model=list[LookupItem])
def lookup_expense_items(
    q: str | None = Query(None),
    limit: int = Query(500, ge=1, le=5000),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[LookupItem]:
    _check(db, actor, _VIEW_PERM)
    with _get_conn(db, tid) as conn:
        try:
            items = ds_lookup.fetch_expense_items(conn, q=q, limit=limit)
        except AppError:
            raise
        except Exception as exc:
            detail = str(exc).split("\n")[0][:300]
            logger.error("fetch_expense_items failed: %s", detail)
            raise AppError(
                f"Truy vấn ExpenseItem thất bại: {detail}",
                status_code=502,
                code="datasource_query_failed",
            ) from None
    return [LookupItem(**i) for i in items]
