from types import SimpleNamespace

from app.core.csrf import verify_csrf
from app.core.errors import AppError


def test_verify_csrf_accepts_matching_header_and_cookie() -> None:
    request = SimpleNamespace(cookies={"qtct_csrf": "token"})
    verify_csrf(request, x_csrf_token="token")


def test_verify_csrf_rejects_missing_header() -> None:
    request = SimpleNamespace(cookies={"qtct_csrf": "token"})
    try:
        verify_csrf(request, x_csrf_token=None)
    except AppError as exc:
        assert exc.code == "csrf_invalid"
    else:  # pragma: no cover
        raise AssertionError("expected csrf failure")

