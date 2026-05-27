from typing import Any

from app.core.errors import AppError


REQUIRED_TEMPLATE_KEYS = {"datasets", "filters", "visuals", "layout"}


def validate_report_template(definition: dict[str, Any]) -> None:
    missing = REQUIRED_TEMPLATE_KEYS.difference(definition.keys())
    if missing:
        raise AppError(
            f"Report template is missing required keys: {', '.join(sorted(missing))}",
            code="report_template_invalid",
        )

