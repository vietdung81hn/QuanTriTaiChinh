from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.audit import hooks as audit_hooks
from app.auth.dependencies import require_internal_admin
from app.core.csrf import verify_csrf
from app.core.errors import AppError
from app.db.context import set_app_context
from app.db.session import get_db
from app.tenants.models import Tenant
from app.tenants.schemas import TenantContextSelect
from app.users.models import User

router = APIRouter()


@router.post("/context", dependencies=[Depends(verify_csrf)])
def select_tenant_context(
    payload: TenantContextSelect,
    db: Session = Depends(get_db),
    actor: User = Depends(require_internal_admin),
) -> dict[str, str]:
    tenant = db.get(Tenant, payload.tenant_id)
    if tenant is None:
        raise AppError("Tenant not found", status_code=404, code="tenant_not_found")
    set_app_context(db, user_id=actor.id, tenant_id=tenant.id, is_internal_admin=True)
    audit_hooks.internal_admin_tenant_context_selected(db, actor_user_id=actor.id, target_id=tenant.id)
    db.commit()
    return {"tenant_id": str(tenant.id)}
