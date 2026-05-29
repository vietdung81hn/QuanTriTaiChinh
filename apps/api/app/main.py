import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.core.errors import register_exception_handlers
from app.core.health import router as health_router

logger = logging.getLogger(__name__)


def _validate_startup() -> None:
    settings = get_settings()
    if settings.secret_provider_mode == "local-aes-gcm":
        from app.security.secrets import LocalAesGcmSecretProvider
        LocalAesGcmSecretProvider(settings.aes_encryption_key)
    if not settings.cookie_secure:
        logger.warning(
            "cookie_secure=False — set COOKIE_SECURE=true in production to prevent "
            "session cookies being sent over plain HTTP."
        )


@asynccontextmanager
async def lifespan(app: FastAPI):
    _validate_startup()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="QuanTriTaiChinh API", version="0.1.0", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[str(origin) for origin in settings.cors_origins],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    register_exception_handlers(app)
    app.include_router(health_router)

    from app.auth.routes import router as auth_router
    from app.cashflow.routes import cashflow_router, funds_router
    from app.datasources.routes import router as datasource_router
    from app.debt.routes import router as debt_router
    from app.debt_plans.routes import router as debt_plans_router
    from app.financial.routes import router as financial_router
    from app.forecast.routes import router as forecast_router
    from app.marketing.routes import router as marketing_router
    from app.rbac.routes import router as rbac_router
    from app.reports.routes import router as report_router
    from app.tenants.routes import router as tenant_router
    from app.users.routes import router as user_router

    app.include_router(auth_router, prefix="/auth")
    app.include_router(tenant_router, prefix="/tenants")
    app.include_router(user_router, prefix="/users")
    app.include_router(rbac_router, prefix="/roles")
    app.include_router(datasource_router, prefix="/datasources")
    app.include_router(report_router, prefix="/reports")
    app.include_router(cashflow_router, prefix="/cashflow")
    app.include_router(funds_router, prefix="/funds")
    app.include_router(debt_router, prefix="/debt")
    app.include_router(debt_plans_router, prefix="/debt")
    app.include_router(forecast_router, prefix="/forecast")
    app.include_router(financial_router, prefix="/financial")
    app.include_router(marketing_router, prefix="/marketing")
    return app


app = create_app()

