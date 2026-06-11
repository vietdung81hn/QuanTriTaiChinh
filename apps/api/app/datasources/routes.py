from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.auth.dependencies import get_current_user
from app.core.csrf import verify_csrf
from app.core.errors import AppError
from app.datasources.schemas import ConnectionTestResult, DatasourceCreate, DatasourceRead, DatasourceTestParams, DatasourceUpdate
from app.datasources.service import DatasourceService
from app.db.context import set_app_context
from app.db.session import get_db
from app.rbac.service import RbacService
from app.users.models import User

router = APIRouter(tags=["datasources"])

_MANAGE_PERMISSION = "admin.datasource.manage"


def _check_manage(db: Session, actor: User) -> None:
    if not RbacService(db).has_permission(actor, _MANAGE_PERMISSION):
        raise AppError("Forbidden", status_code=403, code="forbidden")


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


@router.get("", response_model=list[DatasourceRead])
def list_datasources(tid: UUID = Depends(_get_tid), db: Session = Depends(get_db)):
    return DatasourceService(db).list(tid)


@router.post("", response_model=DatasourceRead, status_code=201, dependencies=[Depends(verify_csrf)])
def create_datasource(
    payload: DatasourceCreate,
    tid: UUID = Depends(_get_tid),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
):
    _check_manage(db, actor)
    result = DatasourceService(db).create(payload, actor, tid)
    db.commit()
    return result


@router.post("/test-connection", response_model=ConnectionTestResult, dependencies=[Depends(verify_csrf)])
def test_connection_params(
    payload: DatasourceTestParams,
    tid: UUID = Depends(_get_tid),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
):
    _check_manage(db, actor)
    return DatasourceService(db).test_params(payload, actor, tid)


@router.post("/{datasource_id}/test", response_model=ConnectionTestResult, dependencies=[Depends(verify_csrf)])
def test_datasource(
    datasource_id: UUID,
    tid: UUID = Depends(_get_tid),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
):
    _check_manage(db, actor)
    result = DatasourceService(db).test(datasource_id, actor, tid)
    db.commit()
    return result


@router.patch("/{datasource_id}", response_model=DatasourceRead, dependencies=[Depends(verify_csrf)])
def update_datasource(
    datasource_id: UUID,
    payload: DatasourceUpdate,
    tid: UUID = Depends(_get_tid),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
):
    _check_manage(db, actor)
    result = DatasourceService(db).update(datasource_id, payload, actor, tid)
    db.commit()
    return result


@router.post("/{datasource_id}/activate", response_model=DatasourceRead, dependencies=[Depends(verify_csrf)])
def activate_datasource(
    datasource_id: UUID,
    tid: UUID = Depends(_get_tid),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
):
    _check_manage(db, actor)
    result = DatasourceService(db).activate(datasource_id, actor, tid)
    db.commit()
    return result


@router.delete("/{datasource_id}", status_code=204, dependencies=[Depends(verify_csrf)])
def delete_datasource(
    datasource_id: UUID,
    tid: UUID = Depends(_get_tid),
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
) -> None:
    _check_manage(db, actor)
    DatasourceService(db).delete(datasource_id, actor, tid)
    db.commit()
