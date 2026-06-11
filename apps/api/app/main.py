import asyncio
import logging
from contextlib import asynccontextmanager, suppress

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
    from app.ai_analysis.cleanup import ai_cleanup_loop
    from app.observability.cleanup import error_log_cleanup_loop

    _validate_startup()
    settings = get_settings()
    cleanup_tasks = [
        asyncio.create_task(ai_cleanup_loop(settings.ai_history_retention_days)),
        asyncio.create_task(error_log_cleanup_loop(settings.error_log_retention_days)),
    ]
    try:
        yield
    finally:
        for task in cleanup_tasks:
            task.cancel()
        for task in cleanup_tasks:
            with suppress(asyncio.CancelledError):
                await task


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

    # Populate the report dataset-handler registry (import side effects).
    # Use a non-`app` binding so this import does not shadow the FastAPI `app` local.
    from app.reports import handlers as _report_handlers  # noqa: F401

    app.include_router(health_router)

    from app.admin.routes import router as admin_router
    from app.ai_analysis.routes import router as ai_router
    from app.auth.routes import router as auth_router
    from app.cashflow.routes import cashflow_router, funds_router
    from app.datasources.routes import router as datasource_router
    from app.debt.routes import router as debt_router
    from app.debt_plans.routes import router as debt_plans_router
    from app.financial.routes import router as financial_router
    from app.financial_statements.routes import router as financial_statements_router
    from app.forecast.routes import router as forecast_router
    from app.marketing.routes import router as marketing_router
    from app.observability.routes import router as observability_router
    from app.rbac.routes import permissions_router, roles_router
    from app.reports.routes import router as report_router
    from app.tenants.routes import router as tenant_router
    from app.users.routes import router as user_router

    app.include_router(auth_router, prefix="/auth")
    app.include_router(tenant_router, prefix="/tenants")
    app.include_router(user_router, prefix="/users")
    app.include_router(roles_router, prefix="/roles")
    app.include_router(permissions_router, prefix="/permissions")
    app.include_router(datasource_router, prefix="/datasources")
    app.include_router(report_router, prefix="/reports")
    app.include_router(cashflow_router, prefix="/cashflow")
    app.include_router(funds_router, prefix="/funds")
    app.include_router(debt_router, prefix="/debt")
    app.include_router(debt_plans_router, prefix="/debt")
    app.include_router(forecast_router, prefix="/forecast")
    app.include_router(financial_router, prefix="/financial")
    app.include_router(financial_statements_router, prefix="/financial-statements")
    app.include_router(marketing_router, prefix="/marketing")
    app.include_router(ai_router, prefix="/ai")
    app.include_router(admin_router, prefix="/admin")
    app.include_router(observability_router, prefix="/admin")
    return app


app = create_app()
