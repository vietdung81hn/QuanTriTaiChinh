from fastapi import Header, Request

from app.core.config import get_settings
from app.core.errors import AppError


def verify_csrf(request: Request, x_csrf_token: str | None = Header(default=None)) -> None:
    cookie_value = request.cookies.get(get_settings().csrf_cookie_name)
    if not cookie_value or not x_csrf_token or cookie_value != x_csrf_token:
        raise AppError("CSRF token is invalid", status_code=403, code="csrf_invalid")

