from __future__ import annotations

from typing import Any
from uuid import UUID

from sqlalchemy.orm import Session

from app.audit.schemas import AuditEventCreate
from app.audit.service import AuditService


FOUNDATION_AUDIT_EVENTS = {
    "marketing_app_created",
    "marketing_bulk_import",
    "marketing_campaign_created",
    "marketing_campaign_status_changed",
    "marketing_checkpoint_upserted",
    "marketing_checkpoint_deleted",
    "marketing_scenario_created",
    "marketing_scenario_updated",
    "marketing_scenario_deleted",
    "marketing_scenario_activated",
    "marketing_scenario_lines_bulk_upsert",
    "marketing_scenario_cloned",
    "marketing_baseline_locked",
    "marketing_baseline_unlocked",
    "login_success",
    "login_failed",
    "logout",
    "otp_sent",
    "otp_verified",
    "otp_failed",
    "otp_expired",
    "token_refreshed",
    "token_revoked",
    "reuse_detected",
    "tenant_created",
    "tenant_updated",
    "user_created",
    "user_updated",
    "role_assigned",
    "role_removed",
    "datasource_created",
    "datasource_updated",
    "datasource_deleted",
    "connection_tested",
    "report_viewed",
    "cashflow_report_viewed",
    "permission_granted",
    "permission_revoked",
    "internal_admin_tenant_context_selected",
    "supplemental_data_created",
    "supplemental_data_updated",
    "supplemental_data_deleted",
    "debt_report_viewed",
    "debt_plan_created",
    "debt_plan_updated",
    "debt_plan_deleted",
    "debt_plan_duplicated",
    "debt_plan_imported",
    "debt_plan_payment_recorded",
    "debt_plan_payment_deleted",
    "debt_plan_attachment_uploaded",
    "debt_plan_attachment_deleted",
    "forecast_plan_saved",
    "forecast_plan_deleted",
}


def write_foundation_event(
    db: Session,
    event_type: str,
    *,
    tenant_id: UUID | None = None,
    actor_user_id: UUID | None = None,
    target_type: str | None = None,
    target_id: UUID | None = None,
    metadata: dict[str, Any] | None = None,
) -> None:
    if event_type not in FOUNDATION_AUDIT_EVENTS:
        raise ValueError(f"Unsupported foundation audit event: {event_type}")
    AuditService(db).write(
        AuditEventCreate(
            event_type=event_type,
            tenant_id=tenant_id,
            actor_user_id=actor_user_id,
            target_type=target_type,
            target_id=target_id,
            metadata=metadata or {},
        )
    )


def login_success(db: Session, *, tenant_id: UUID | None, actor_user_id: UUID) -> None:
    write_foundation_event(db, "login_success", tenant_id=tenant_id, actor_user_id=actor_user_id)


def login_failed(db: Session, *, email: str) -> None:
    write_foundation_event(db, "login_failed", metadata={"email": email})


def logout(db: Session, *, tenant_id: UUID | None = None, actor_user_id: UUID | None = None) -> None:
    write_foundation_event(db, "logout", tenant_id=tenant_id, actor_user_id=actor_user_id)


def otp_sent(db: Session, *, tenant_id: UUID | None, actor_user_id: UUID) -> None:
    write_foundation_event(db, "otp_sent", tenant_id=tenant_id, actor_user_id=actor_user_id)


def otp_verified(db: Session, *, tenant_id: UUID | None, actor_user_id: UUID) -> None:
    write_foundation_event(db, "otp_verified", tenant_id=tenant_id, actor_user_id=actor_user_id)


def otp_failed(
    db: Session,
    *,
    tenant_id: UUID | None = None,
    actor_user_id: UUID | None = None,
    reason: str,
) -> None:
    write_foundation_event(
        db,
        "otp_failed",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        metadata={"reason": reason},
    )


def otp_expired(
    db: Session,
    *,
    tenant_id: UUID | None = None,
    actor_user_id: UUID | None = None,
) -> None:
    write_foundation_event(db, "otp_expired", tenant_id=tenant_id, actor_user_id=actor_user_id)


def token_refreshed(db: Session, *, tenant_id: UUID | None, actor_user_id: UUID) -> None:
    write_foundation_event(db, "token_refreshed", tenant_id=tenant_id, actor_user_id=actor_user_id)


def token_revoked(db: Session, *, tenant_id: UUID | None, actor_user_id: UUID | None) -> None:
    write_foundation_event(db, "token_revoked", tenant_id=tenant_id, actor_user_id=actor_user_id)


def reuse_detected(db: Session, *, tenant_id: UUID | None, actor_user_id: UUID | None) -> None:
    write_foundation_event(db, "reuse_detected", tenant_id=tenant_id, actor_user_id=actor_user_id)


def tenant_created(db: Session, *, actor_user_id: UUID, target_id: UUID, slug: str) -> None:
    write_foundation_event(
        db,
        "tenant_created",
        tenant_id=target_id,
        actor_user_id=actor_user_id,
        target_type="tenant",
        target_id=target_id,
        metadata={"slug": slug},
    )


def tenant_updated(db: Session, *, actor_user_id: UUID, target_id: UUID, metadata: dict[str, Any]) -> None:
    write_foundation_event(
        db,
        "tenant_updated",
        tenant_id=target_id,
        actor_user_id=actor_user_id,
        target_type="tenant",
        target_id=target_id,
        metadata=metadata,
    )


def user_created(db: Session, *, tenant_id: UUID, actor_user_id: UUID, target_id: UUID) -> None:
    write_foundation_event(
        db,
        "user_created",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="user",
        target_id=target_id,
    )


def user_updated(
    db: Session,
    *,
    tenant_id: UUID,
    actor_user_id: UUID,
    target_id: UUID,
    metadata: dict[str, Any],
) -> None:
    write_foundation_event(
        db,
        "user_updated",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="user",
        target_id=target_id,
        metadata=metadata,
    )


def role_assigned(db: Session, *, tenant_id: UUID, actor_user_id: UUID, target_id: UUID) -> None:
    write_foundation_event(
        db,
        "role_assigned",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="user_role",
        target_id=target_id,
    )


def role_removed(db: Session, *, tenant_id: UUID, actor_user_id: UUID, target_id: UUID) -> None:
    write_foundation_event(
        db,
        "role_removed",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="user_role",
        target_id=target_id,
    )


def datasource_created(
    db: Session,
    *,
    tenant_id: UUID,
    actor_user_id: UUID,
    target_id: UUID,
    metadata: dict[str, Any],
) -> None:
    write_foundation_event(
        db,
        "datasource_created",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="tenant_datasource",
        target_id=target_id,
        metadata=metadata,
    )


def datasource_updated(
    db: Session,
    *,
    tenant_id: UUID,
    actor_user_id: UUID,
    target_id: UUID,
    metadata: dict[str, Any],
) -> None:
    write_foundation_event(
        db,
        "datasource_updated",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="tenant_datasource",
        target_id=target_id,
        metadata=metadata,
    )


def datasource_deleted(db: Session, *, tenant_id: UUID, actor_user_id: UUID, target_id: UUID) -> None:
    write_foundation_event(
        db,
        "datasource_deleted",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="tenant_datasource",
        target_id=target_id,
    )


def connection_tested(db: Session, *, tenant_id: UUID, actor_user_id: UUID, target_id: UUID, ok: bool) -> None:
    write_foundation_event(
        db,
        "connection_tested",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="tenant_datasource",
        target_id=target_id,
        metadata={"ok": ok},
    )


def report_viewed(db: Session, *, tenant_id: UUID | None, actor_user_id: UUID, target_id: UUID) -> None:
    write_foundation_event(
        db,
        "report_viewed",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="report_template",
        target_id=target_id,
    )


def permission_granted(db: Session, *, tenant_id: UUID, actor_user_id: UUID, target_id: UUID) -> None:
    write_foundation_event(
        db,
        "permission_granted",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="report_permission",
        target_id=target_id,
    )


def permission_revoked(db: Session, *, tenant_id: UUID, actor_user_id: UUID, target_id: UUID) -> None:
    write_foundation_event(
        db,
        "permission_revoked",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="report_permission",
        target_id=target_id,
    )


def cashflow_report_viewed(
    db: Session,
    *,
    tenant_id: UUID | None,
    actor_user_id: UUID,
    endpoint: str,
) -> None:
    write_foundation_event(
        db,
        "cashflow_report_viewed",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        metadata={"endpoint": endpoint},
    )


def debt_report_viewed(
    db: Session,
    *,
    tenant_id: UUID | None,
    actor_user_id: UUID,
    endpoint: str,
) -> None:
    write_foundation_event(
        db,
        "debt_report_viewed",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        metadata={"endpoint": endpoint},
    )


def internal_admin_tenant_context_selected(
    db: Session,
    *,
    actor_user_id: UUID,
    target_id: UUID,
) -> None:
    write_foundation_event(
        db,
        "internal_admin_tenant_context_selected",
        tenant_id=target_id,
        actor_user_id=actor_user_id,
        target_type="tenant",
        target_id=target_id,
    )


def supplemental_data_created(db: Session, *, tenant_id: UUID, actor_user_id: UUID, target_id: UUID) -> None:
    write_foundation_event(
        db,
        "supplemental_data_created",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="report_supplemental_data",
        target_id=target_id,
    )


def supplemental_data_updated(db: Session, *, tenant_id: UUID, actor_user_id: UUID, target_id: UUID) -> None:
    write_foundation_event(
        db,
        "supplemental_data_updated",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="report_supplemental_data",
        target_id=target_id,
    )


def supplemental_data_deleted(db: Session, *, tenant_id: UUID, actor_user_id: UUID, target_id: UUID) -> None:
    write_foundation_event(
        db,
        "supplemental_data_deleted",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="report_supplemental_data",
        target_id=target_id,
    )


def forecast_plan_saved(db: Session, *, tenant_id: UUID, actor_user_id: UUID, year: int) -> None:
    write_foundation_event(
        db,
        "forecast_plan_saved",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        metadata={"year": year},
    )


def forecast_plan_deleted(db: Session, *, tenant_id: UUID, actor_user_id: UUID, year: int) -> None:
    write_foundation_event(
        db,
        "forecast_plan_deleted",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        metadata={"year": year},
    )


def marketing_app_created(db: Session, *, tenant_id: UUID, actor_user_id: UUID, target_id: UUID, code: str) -> None:
    write_foundation_event(
        db,
        "marketing_app_created",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="app_portfolio",
        target_id=target_id,
        metadata={"code": code},
    )


def marketing_bulk_import(db: Session, *, tenant_id: UUID, actor_user_id: UUID, count: int) -> None:
    write_foundation_event(
        db,
        "marketing_bulk_import",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        metadata={"record_count": count},
    )


def marketing_campaign_created(
    db: Session, *, tenant_id: UUID, actor_user_id: UUID, target_id: UUID, app_code: str
) -> None:
    write_foundation_event(
        db,
        "marketing_campaign_created",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="marketing_campaign",
        target_id=target_id,
        metadata={"app_code": app_code},
    )


def marketing_campaign_status_changed(
    db: Session,
    *,
    tenant_id: UUID,
    actor_user_id: UUID,
    target_id: UUID,
    old_status: str,
    new_status: str,
) -> None:
    write_foundation_event(
        db,
        "marketing_campaign_status_changed",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="marketing_campaign",
        target_id=target_id,
        metadata={"old_status": old_status, "new_status": new_status},
    )


def marketing_checkpoint_upserted(
    db: Session,
    *,
    tenant_id: UUID,
    actor_user_id: UUID,
    target_id: UUID,
    app_id: UUID,
    year: int,
    month: int,
    cutoff_day: int,
) -> None:
    write_foundation_event(
        db,
        "marketing_checkpoint_upserted",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="app_kpi_checkpoint",
        target_id=target_id,
        metadata={
            "app_id": str(app_id),
            "year": year,
            "month": month,
            "cutoff_day": cutoff_day,
        },
    )


def marketing_checkpoint_deleted(
    db: Session,
    *,
    tenant_id: UUID,
    actor_user_id: UUID,
    target_id: UUID,
) -> None:
    write_foundation_event(
        db,
        "marketing_checkpoint_deleted",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="app_kpi_checkpoint",
        target_id=target_id,
    )


def marketing_scenario_created(
    db: Session, *, tenant_id: UUID, actor_user_id: UUID, target_id: UUID, name: str, type_: str
) -> None:
    write_foundation_event(
        db,
        "marketing_scenario_created",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="marketing_scenario",
        target_id=target_id,
        metadata={"name": name, "type": type_},
    )


def marketing_scenario_updated(
    db: Session, *, tenant_id: UUID, actor_user_id: UUID, target_id: UUID, changed: dict[str, Any]
) -> None:
    write_foundation_event(
        db,
        "marketing_scenario_updated",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="marketing_scenario",
        target_id=target_id,
        metadata={"changed": changed},
    )


def marketing_scenario_deleted(
    db: Session, *, tenant_id: UUID, actor_user_id: UUID, target_id: UUID
) -> None:
    write_foundation_event(
        db,
        "marketing_scenario_deleted",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="marketing_scenario",
        target_id=target_id,
    )


def marketing_scenario_activated(
    db: Session,
    *,
    tenant_id: UUID,
    actor_user_id: UUID,
    target_id: UUID,
    sync_mode: str,
    applied: int,
    inserted: int,
) -> None:
    write_foundation_event(
        db,
        "marketing_scenario_activated",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="marketing_scenario",
        target_id=target_id,
        metadata={"sync_mode": sync_mode, "applied": applied, "inserted": inserted},
    )


def marketing_scenario_lines_bulk_upsert(
    db: Session, *, tenant_id: UUID, actor_user_id: UUID, target_id: UUID, count: int
) -> None:
    write_foundation_event(
        db,
        "marketing_scenario_lines_bulk_upsert",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="marketing_scenario",
        target_id=target_id,
        metadata={"line_count": count},
    )


def marketing_scenario_cloned(
    db: Session,
    *,
    tenant_id: UUID,
    actor_user_id: UUID,
    target_id: UUID,
    source_id: UUID,
    new_name: str,
) -> None:
    write_foundation_event(
        db,
        "marketing_scenario_cloned",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="marketing_scenario",
        target_id=target_id,
        metadata={"source_id": str(source_id), "new_name": new_name},
    )


def marketing_baseline_locked(
    db: Session,
    *,
    tenant_id: UUID,
    actor_user_id: UUID,
    target_id: UUID,
    year: int,
    name: str,
    lines_count: int,
) -> None:
    write_foundation_event(
        db,
        "marketing_baseline_locked",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="marketing_scenario",
        target_id=target_id,
        metadata={"year": year, "name": name, "lines_count": lines_count},
    )


def marketing_baseline_unlocked(
    db: Session,
    *,
    tenant_id: UUID,
    actor_user_id: UUID,
    target_id: UUID,
) -> None:
    write_foundation_event(
        db,
        "marketing_baseline_unlocked",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="marketing_scenario",
        target_id=target_id,
    )


# ── Debt plans ────────────────────────────────────────────────────────────────

def debt_plan_created(
    db: Session,
    *,
    tenant_id: UUID,
    actor_user_id: UUID,
    target_id: UUID,
    plan_type: str,
    amount_vnd: str,
) -> None:
    write_foundation_event(
        db,
        "debt_plan_created",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="debt_plan",
        target_id=target_id,
        metadata={"plan_type": plan_type, "amount_vnd": amount_vnd},
    )


def debt_plan_updated(
    db: Session,
    *,
    tenant_id: UUID,
    actor_user_id: UUID,
    target_id: UUID,
    changed: list[str],
) -> None:
    write_foundation_event(
        db,
        "debt_plan_updated",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="debt_plan",
        target_id=target_id,
        metadata={"changed": changed},
    )


def debt_plan_deleted(
    db: Session, *, tenant_id: UUID, actor_user_id: UUID, target_id: UUID
) -> None:
    write_foundation_event(
        db,
        "debt_plan_deleted",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="debt_plan",
        target_id=target_id,
    )


def debt_plan_duplicated(
    db: Session, *, tenant_id: UUID, actor_user_id: UUID, count: int
) -> None:
    write_foundation_event(
        db,
        "debt_plan_duplicated",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        metadata={"count": count},
    )


def debt_plan_imported(
    db: Session, *, tenant_id: UUID, actor_user_id: UUID, count: int, errors: int
) -> None:
    write_foundation_event(
        db,
        "debt_plan_imported",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        metadata={"created": count, "errors": errors},
    )


def debt_plan_payment_recorded(
    db: Session,
    *,
    tenant_id: UUID,
    actor_user_id: UUID,
    target_id: UUID,
    plan_id: UUID,
    amount: str,
) -> None:
    write_foundation_event(
        db,
        "debt_plan_payment_recorded",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="debt_plan_payment",
        target_id=target_id,
        metadata={"plan_id": str(plan_id), "amount": amount},
    )


def debt_plan_payment_deleted(
    db: Session,
    *,
    tenant_id: UUID,
    actor_user_id: UUID,
    target_id: UUID,
    plan_id: UUID,
) -> None:
    write_foundation_event(
        db,
        "debt_plan_payment_deleted",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="debt_plan_payment",
        target_id=target_id,
        metadata={"plan_id": str(plan_id)},
    )


def debt_plan_attachment_uploaded(
    db: Session,
    *,
    tenant_id: UUID,
    actor_user_id: UUID,
    target_id: UUID,
    plan_id: UUID,
    filename: str,
    size_bytes: int,
) -> None:
    write_foundation_event(
        db,
        "debt_plan_attachment_uploaded",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="debt_plan_attachment",
        target_id=target_id,
        metadata={"plan_id": str(plan_id), "filename": filename, "size_bytes": size_bytes},
    )


def debt_plan_attachment_deleted(
    db: Session,
    *,
    tenant_id: UUID,
    actor_user_id: UUID,
    target_id: UUID,
    plan_id: UUID,
) -> None:
    write_foundation_event(
        db,
        "debt_plan_attachment_deleted",
        tenant_id=tenant_id,
        actor_user_id=actor_user_id,
        target_type="debt_plan_attachment",
        target_id=target_id,
        metadata={"plan_id": str(plan_id)},
    )
