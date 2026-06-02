from sqlalchemy.orm import Session

from app.rbac.service import RbacService
from app.reports.models import ReportTemplate
from app.users.models import User


class ReportAuthorizationService:
    def __init__(self, db: Session) -> None:
        self.rbac = RbacService(db)

    def can_view(self, user: User, report: ReportTemplate) -> bool:
        if user.is_internal_admin:
            return True
        if report.scope == "tenant" and report.tenant_id != user.tenant_id:
            return False
        return self.rbac.has_permission(user, report.required_permission)

