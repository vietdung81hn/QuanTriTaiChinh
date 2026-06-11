from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.audit import hooks as audit_hooks
from app.core.errors import AppError
from app.rbac.service import RbacService
from app.reports.authorization import ReportAuthorizationService
from app.reports.models import ReportGridCell, ReportPermission, ReportSupplementalData, ReportTemplate
from app.reports.repository import ReportRepository
from app.reports.schemas import ReportCreate, ReportDefinition, ReportPermissionGrant, ReportRead, ReportUpdate, SupplementalDataUpsert
from app.reports.template_schema import validate_report_template
from app.users.models import User

_BUILDER_EDIT = "report_builder.edit"


class ReportCatalogService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = ReportRepository(db)
        self.authz = ReportAuthorizationService(db)

    def _require_manage(self, actor: User) -> None:
        if not RbacService(self.db).has_permission(actor, _BUILDER_EDIT):
            raise AppError("Forbidden", status_code=403, code="forbidden")

    def create_template(self, payload: ReportCreate, actor: User) -> ReportTemplate:
        self._require_manage(actor)
        if payload.scope == "global" and not actor.is_internal_admin:
            raise AppError("Only internal admins can create global templates", status_code=403, code="forbidden")
        if payload.scope == "tenant" and actor.tenant_id is None:
            raise AppError("Tenant context required", status_code=400, code="tenant_context_required")
        validate_report_template(payload.definition)
        tenant_id = None if payload.scope == "global" else actor.tenant_id
        existing = self.repo.get_by_key(payload.key, tenant_id)
        if existing is not None:
            raise AppError(f"Template key '{payload.key}' already exists", status_code=409, code="report_key_conflict")
        report = ReportTemplate(
            tenant_id=tenant_id,
            key=payload.key,
            name=payload.name,
            scope=payload.scope,
            required_permission=payload.required_permission,
            definition=payload.definition,
        )
        self.db.add(report)
        self.db.flush()
        audit_hooks.report_template_created(
            self.db, tenant_id=tenant_id, actor_user_id=actor.id, target_id=report.id, key=report.key, name=report.name
        )
        return report

    def update_template(self, report_id: UUID, payload: ReportUpdate, actor: User) -> ReportTemplate:
        self._require_manage(actor)
        report = self.repo.get_visible(report_id, actor.tenant_id)
        if report is None:
            raise AppError("Report not found", status_code=404, code="report_not_found")
        if report.scope == "global" and not actor.is_internal_admin:
            raise AppError("Forbidden", status_code=403, code="forbidden")
        changed: list[str] = []
        if payload.name is not None and payload.name != report.name:
            report.name = payload.name
            changed.append("name")
        if payload.required_permission is not None and payload.required_permission != report.required_permission:
            report.required_permission = payload.required_permission
            changed.append("required_permission")
        if payload.definition is not None:
            validate_report_template(payload.definition)
            report.definition = payload.definition
            changed.append("definition")
        if changed:
            self.db.flush()
            audit_hooks.report_template_updated(
                self.db, tenant_id=report.tenant_id, actor_user_id=actor.id, target_id=report.id, changed=changed
            )
        return report

    def delete_template(self, report_id: UUID, actor: User) -> None:
        self._require_manage(actor)
        report = self.repo.get_visible(report_id, actor.tenant_id)
        if report is None:
            raise AppError("Report not found", status_code=404, code="report_not_found")
        if report.scope == "global" and not actor.is_internal_admin:
            raise AppError("Forbidden", status_code=403, code="forbidden")
        tenant_id = report.tenant_id
        target_id = report.id
        key = report.key
        # Hard-delete grid cells so the key can be reused without inheriting stale data.
        self.db.execute(
            delete(ReportGridCell).where(
                ReportGridCell.tenant_id == tenant_id,
                ReportGridCell.report_key == key,
            )
        )
        report.is_active = False
        self.db.flush()
        audit_hooks.report_template_deleted(
            self.db, tenant_id=tenant_id, actor_user_id=actor.id, target_id=target_id, key=key
        )

    def list_authorized(self, user: User) -> list[ReportRead]:
        reports = [r for r in self.repo.list_visible(user.tenant_id) if self.authz.can_view(user, r)]
        return [ReportRead.model_validate(report) for report in reports]

    def get_definition(self, report_id: UUID, user: User) -> ReportDefinition:
        report = self.repo.get_visible(report_id, user.tenant_id)
        if report is None or not self.authz.can_view(user, report):
            raise AppError("Report not found", status_code=404, code="report_not_found")
        audit_hooks.report_viewed(self.db, tenant_id=user.tenant_id, actor_user_id=user.id, target_id=report.id)
        return ReportDefinition.model_validate(report)

    def grant_permission(self, report_id: UUID, payload: ReportPermissionGrant, actor: User) -> ReportPermission:
        if actor.tenant_id is None:
            raise AppError("Tenant context required", status_code=400, code="tenant_context_required")
        if not actor.is_internal_admin and not actor.is_tenant_admin:
            raise AppError("Tenant admin required", status_code=403, code="tenant_admin_required")
        if payload.role_id is None and payload.user_id is None:
            raise AppError("Permission target required", status_code=400, code="permission_target_required")
        report = self.repo.get_visible(report_id, actor.tenant_id)
        if report is None:
            raise AppError("Report not found", status_code=404, code="report_not_found")
        permission = ReportPermission(
            tenant_id=actor.tenant_id,
            report_template_id=report.id,
            permission_key=payload.permission_key,
            role_id=payload.role_id,
            user_id=payload.user_id,
        )
        self.db.add(permission)
        self.db.flush()
        audit_hooks.permission_granted(
            self.db,
            tenant_id=actor.tenant_id,
            actor_user_id=actor.id,
            target_id=permission.id,
        )
        return permission

    def revoke_permission(self, permission_id: UUID, actor: User) -> None:
        if actor.tenant_id is None:
            raise AppError("Tenant context required", status_code=400, code="tenant_context_required")
        if not actor.is_internal_admin and not actor.is_tenant_admin:
            raise AppError("Tenant admin required", status_code=403, code="tenant_admin_required")
        permission = self.db.scalar(
            select(ReportPermission).where(
                ReportPermission.id == permission_id,
                ReportPermission.tenant_id == actor.tenant_id,
            )
        )
        if permission is None:
            raise AppError("Permission not found", status_code=404, code="permission_not_found")
        target_id = permission.id
        self.db.delete(permission)
        audit_hooks.permission_revoked(
            self.db,
            tenant_id=actor.tenant_id,
            actor_user_id=actor.id,
            target_id=target_id,
        )
        self.db.flush()


class ReportSupplementalDataService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = ReportRepository(db)
        self.authz = ReportAuthorizationService(db)

    def _require_report_access(self, report_key: str, user: User, tid: UUID) -> None:
        if user.is_internal_admin:
            return
        report = self.repo.get_by_key(report_key, tid)
        if report is None or not self.authz.can_view(user, report):
            raise AppError("Report not found", status_code=404, code="report_not_found")

    def _require_edit(self, user: User) -> None:
        if not RbacService(self.db).has_permission(user, _BUILDER_EDIT):
            raise AppError("Forbidden", status_code=403, code="forbidden")

    def list_entries(self, report_key: str, user: User, period: str | None = None, tid: UUID | None = None) -> list[ReportSupplementalData]:
        effective_tid = tid or user.tenant_id
        if effective_tid is None:
            raise AppError("Tenant context required", status_code=400, code="tenant_context_required")
        self._require_report_access(report_key, user, effective_tid)
        query = select(ReportSupplementalData).where(
            ReportSupplementalData.tenant_id == effective_tid,
            ReportSupplementalData.report_key == report_key,
        )
        if period is not None:
            query = query.where(ReportSupplementalData.period == period)
        return list(self.db.scalars(query.order_by(ReportSupplementalData.created_at)))

    def upsert(self, report_key: str, payload: SupplementalDataUpsert, user: User, tid: UUID | None = None) -> ReportSupplementalData:
        effective_tid = tid or user.tenant_id
        if effective_tid is None:
            raise AppError("Tenant context required", status_code=400, code="tenant_context_required")
        self._require_report_access(report_key, user, effective_tid)
        self._require_edit(user)
        period = payload.period or ""
        row_key = payload.row_key or ""
        existing = self.db.scalar(
            select(ReportSupplementalData).where(
                ReportSupplementalData.tenant_id == effective_tid,
                ReportSupplementalData.report_key == report_key,
                ReportSupplementalData.scope == payload.scope,
                ReportSupplementalData.period == period,
                ReportSupplementalData.row_key == row_key,
            )
        )
        if existing is not None:
            existing.data = payload.data
            existing.updated_by = user.id
            self.db.flush()
            audit_hooks.supplemental_data_updated(
                self.db, tenant_id=effective_tid, actor_user_id=user.id, target_id=existing.id
            )
            return existing

        entry = ReportSupplementalData(
            tenant_id=effective_tid,
            report_key=report_key,
            scope=payload.scope,
            period=period,
            row_key=row_key,
            data=payload.data,
            created_by=user.id,
        )
        self.db.add(entry)
        self.db.flush()
        audit_hooks.supplemental_data_created(
            self.db, tenant_id=effective_tid, actor_user_id=user.id, target_id=entry.id
        )
        return entry

    def delete(self, entry_id: UUID, user: User) -> None:
        if user.tenant_id is None:
            raise AppError("Tenant context required", status_code=400, code="tenant_context_required")
        self._require_edit(user)
        entry = self.db.scalar(
            select(ReportSupplementalData).where(
                ReportSupplementalData.id == entry_id,
                ReportSupplementalData.tenant_id == user.tenant_id,
            )
        )
        if entry is None:
            raise AppError("Entry not found", status_code=404, code="supplemental_data_not_found")
        target_id = entry.id
        self.db.delete(entry)
        self.db.flush()
        audit_hooks.supplemental_data_deleted(
            self.db, tenant_id=user.tenant_id, actor_user_id=user.id, target_id=target_id
        )
