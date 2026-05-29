"""Local-FS attachment storage for debt plans.

Files are written under: {STORAGE_ROOT}/tenants/{tenant_id}/debt-plans/{plan_id}/{uuid}_{safe_filename}
Interface is intentionally narrow so it can be swapped for S3 later.
"""

from __future__ import annotations

import os
import re
import uuid as _uuid
from pathlib import Path
from uuid import UUID

from app.core.config import get_settings


ALLOWED_MIME = {
    "image/jpeg",
    "image/png",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}
ALLOWED_EXTS = {".jpg", ".jpeg", ".png", ".pdf", ".doc", ".docx", ".xls", ".xlsx"}
MAX_BYTES = 10 * 1024 * 1024  # 10 MB


def _storage_root() -> Path:
    base = os.environ.get("ATTACHMENT_STORAGE_ROOT") or getattr(
        get_settings(), "attachment_storage_root", None
    )
    if not base:
        # Fall back to apps/api/storage relative to this file
        base = Path(__file__).resolve().parent.parent.parent / "storage"
    return Path(base)


_SAFE_RE = re.compile(r"[^A-Za-z0-9._-]+")


def _safe_filename(name: str) -> str:
    name = (name or "file").strip()
    cleaned = _SAFE_RE.sub("_", name)
    return cleaned[:120] or "file"


def validate_upload(filename: str, content: bytes, mime_type: str | None) -> None:
    from app.core.errors import AppError

    if not content:
        raise AppError("File rỗng", status_code=400, code="invalid_file")
    if len(content) > MAX_BYTES:
        raise AppError("File vượt quá 10MB", status_code=400, code="file_too_large")
    ext = Path(filename or "").suffix.lower()
    if ext not in ALLOWED_EXTS:
        raise AppError(
            f"Đuôi file '{ext}' không được phép. Cho phép: {sorted(ALLOWED_EXTS)}",
            status_code=400,
            code="invalid_file_type",
        )


def save_file(tenant_id: UUID, plan_id: UUID, filename: str, content: bytes) -> str:
    """Write file to disk; return relative storage_path (string)."""
    folder = _storage_root() / "tenants" / str(tenant_id) / "debt-plans" / str(plan_id)
    folder.mkdir(parents=True, exist_ok=True)
    safe = _safe_filename(filename)
    storage_name = f"{_uuid.uuid4().hex}_{safe}"
    target = folder / storage_name
    target.write_bytes(content)
    return str(target.relative_to(_storage_root()))


def resolve_path(storage_path: str) -> Path:
    return _storage_root() / storage_path


def delete_file(storage_path: str) -> None:
    p = resolve_path(storage_path)
    try:
        if p.exists():
            p.unlink()
    except OSError:
        pass
