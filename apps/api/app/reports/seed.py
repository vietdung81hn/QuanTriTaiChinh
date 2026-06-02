from __future__ import annotations

import json
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.reports.models import ReportTemplate
from app.reports.template_schema import validate_report_template


def _template_paths(folder: Path, *, include_starters: bool) -> list[Path]:
    paths = sorted(folder.glob("*.json"))
    if include_starters:
        paths.extend(sorted((folder / "starters").glob("*.json")))
    return paths


def seed_report_templates(db: Session, folder: Path, *, include_starters: bool = False) -> int:
    count = 0
    for path in _template_paths(folder, include_starters=include_starters):
        payload = json.loads(path.read_text(encoding="utf-8"))
        definition = payload["definition"]
        validate_report_template(definition)
        existing = db.scalar(select(ReportTemplate).where(ReportTemplate.key == payload["key"]))
        if existing:
            existing.definition = definition
            existing.version = payload.get("version", existing.version + 1)
        else:
            db.add(
                ReportTemplate(
                    key=payload["key"],
                    name=payload["name"],
                    scope=payload.get("scope", "global"),
                    tenant_id=payload.get("tenant_id"),
                    required_permission=payload["required_permission"],
                    definition=definition,
                    version=payload.get("version", 1),
                )
            )
        count += 1
    db.flush()
    return count
