from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse


class AppError(Exception):
    def __init__(self, message: str, status_code: int = 400, code: str = "app_error") -> None:
        self.message = message
        self.status_code = status_code
        self.code = code


def _request_path(request: Request) -> str:
    return f"{request.method} {request.url.path}"


async def app_error_handler(request: Request, exc: AppError) -> JSONResponse:
    # Persist server-side failures (5xx) for remediation analysis; 4xx are client
    # errors and would only add noise.
    if exc.status_code >= 500:
        from app.observability.service import record_error

        record_error(
            level="error",
            source="http",
            message=exc.message,
            error_type="AppError",
            path=_request_path(request),
            status_code=exc.status_code,
            exc=exc,
        )
    return JSONResponse(
        status_code=exc.status_code,
        content={"error": {"code": exc.code, "message": exc.message}},
    )


async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    # Record the full (redacted) traceback, then return a generic 500 that leaks nothing.
    from app.observability.service import record_error

    record_error(
        level="error",
        source="http",
        message=str(exc) or exc.__class__.__name__,
        error_type=exc.__class__.__name__,
        path=_request_path(request),
        status_code=500,
        exc=exc,
    )
    return JSONResponse(
        status_code=500,
        content={"error": {"code": "internal_error", "message": "Đã xảy ra lỗi nội bộ"}},
    )


def register_exception_handlers(app: FastAPI) -> None:
    app.add_exception_handler(AppError, app_error_handler)
    app.add_exception_handler(Exception, unhandled_exception_handler)
