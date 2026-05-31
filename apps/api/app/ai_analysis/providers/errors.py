from __future__ import annotations

import httpx

from app.core.errors import AppError


def llm_http_error(exc: httpx.HTTPStatusError) -> AppError:
    status = exc.response.status_code
    if status in (401, 403):
        return AppError(
            "API key không hợp lệ hoặc không có quyền gọi nhà cung cấp AI",
            status_code=502,
            code="ai_auth_failed",
        )
    if status == 404:
        return AppError(
            "Không tìm thấy model hoặc endpoint AI đã cấu hình",
            status_code=502,
            code="ai_model_not_found",
        )
    if status == 429:
        return AppError(
            "Nhà cung cấp AI đang giới hạn quota hoặc tốc độ gọi API",
            status_code=502,
            code="ai_rate_limited",
        )
    if status == 400:
        return AppError(
            "Nhà cung cấp AI từ chối request. Kiểm tra model, base URL và khả năng hỗ trợ tool calling",
            status_code=502,
            code="ai_bad_request",
        )
    return AppError(
        "Không gọi được nhà cung cấp AI. Vui lòng kiểm tra cấu hình provider",
        status_code=502,
        code="ai_request_failed",
    )


def llm_network_error() -> AppError:
    return AppError(
        "Không kết nối được nhà cung cấp AI",
        status_code=502,
        code="ai_network_error",
    )


def llm_timeout_error() -> AppError:
    return AppError(
        "Nhà cung cấp AI phản hồi quá thời gian chờ. Vui lòng thử lại hoặc hỏi ngắn gọn hơn",
        status_code=502,
        code="ai_request_timeout",
    )
