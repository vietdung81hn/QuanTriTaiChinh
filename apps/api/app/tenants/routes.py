from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth.dependencies import require_internal_admin
from app.core.csrf import verify_csrf
from app.core.errors import AppError
from app.db.session import get_db
from app.tenants.context import router as context_router
from app.tenants.models import Tenant
from app.tenants.repository import TenantRepository
from app.tenants.schemas import TenantCreate, TenantRead, TenantUpdate
from app.tenants.service import TenantService
from app.users.models import User

router = APIRouter(tags=["tenants"])
router.include_router(context_router)


@router.get("", response_model=list[TenantRead])
def list_tenants(db: Session = Depends(get_db), _: User = Depends(require_internal_admin)) -> list:
    return TenantRepository(db).list()


@router.post("", response_model=TenantRead, status_code=201, dependencies=[Depends(verify_csrf)])
def create_tenant(
    payload: TenantCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_internal_admin),
):
    tenant = TenantService(db).create_with_admin(payload, actor)
    db.commit()
    return tenant


@router.patch("/{tenant_id}", response_model=TenantRead, dependencies=[Depends(verify_csrf)])
def update_tenant(
    tenant_id: UUID,
    payload: TenantUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_internal_admin),
):
    tenant = db.get(Tenant, tenant_id)
    if tenant is None:
        raise AppError("Tenant not found", status_code=404, code="tenant_not_found")
    result = TenantService(db).update(tenant, payload, actor)
    db.commit()
    return result
