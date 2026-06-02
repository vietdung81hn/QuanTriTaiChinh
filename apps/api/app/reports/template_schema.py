from typing import Any

from app.core.errors import AppError

REQUIRED_TEMPLATE_KEYS = {"datasets", "filters", "visuals", "layout"}

_ROW_KINDS = {"group", "bound", "manual", "formula"}


def validate_report_template(definition: dict[str, Any]) -> None:
    missing = REQUIRED_TEMPLATE_KEYS.difference(definition.keys())
    if missing:
        raise AppError(
            f"Report template is missing required keys: {', '.join(sorted(missing))}",
            code="report_template_invalid",
        )

    if definition.get("report_type") == "plan_table":
        _validate_plan_table(definition.get("grid"))


def _invalid(message: str) -> AppError:
    return AppError(message, code="report_template_invalid")


def _validate_plan_table(grid: Any) -> None:
    if not isinstance(grid, dict):
        raise _invalid("plan_table template requires a 'grid' object")
    rows = grid.get("rows")
    if not isinstance(rows, list) or not rows:
        raise _invalid("plan_table grid requires a non-empty 'rows' array")

    seen_keys: set[str] = set()
    for idx, row in enumerate(rows):
        if not isinstance(row, dict):
            raise _invalid(f"grid.rows[{idx}] must be an object")
        kind = row.get("kind")
        if kind not in _ROW_KINDS:
            raise _invalid(f"grid.rows[{idx}].kind must be one of {sorted(_ROW_KINDS)}")
        key = row.get("key")
        if not isinstance(key, str) or not key:
            raise _invalid(f"grid.rows[{idx}].key is required")
        if key in seen_keys:
            raise _invalid(f"duplicate grid row key: {key}")
        seen_keys.add(key)
        if not isinstance(row.get("label", ""), str):
            raise _invalid(f"grid.rows[{idx}].label must be a string")

        if kind == "bound":
            _validate_binding(idx, row.get("binding"))
        elif kind == "formula":
            if not isinstance(row.get("formula", ""), str):
                raise _invalid(f"grid.rows[{idx}].formula must be a string")


def _validate_binding(idx: int, binding: Any) -> None:
    # Imported here to avoid import-time ordering concerns; the registry is
    # populated at app startup.
    from app.reports.handlers.registry import get_handler

    if not isinstance(binding, dict):
        raise _invalid(f"grid.rows[{idx}] bound row requires a 'binding' object")

    handler_key = binding.get("handler_key")
    spec = get_handler(handler_key) if isinstance(handler_key, str) else None
    if spec is None:
        raise _invalid(f"grid.rows[{idx}] unknown handler_key: {handler_key!r}")

    mode = binding.get("mode")
    if mode == "basic":
        _validate_basic_params(idx, spec.param_specs, binding.get("params"))
    elif mode == "advanced":
        if spec.advanced_fn is None:
            raise _invalid(f"grid.rows[{idx}] handler does not support advanced binding")
        from app.reports.handlers.compiler import validate as validate_advanced_conditions

        try:
            validate_advanced_conditions(spec, binding.get("conditions"))
        except AppError as exc:
            raise _invalid(f"grid.rows[{idx}] invalid advanced conditions: {exc.message}") from exc
    else:
        raise _invalid(f"grid.rows[{idx}].binding.mode must be 'basic' or 'advanced'")


def _validate_basic_params(idx: int, param_specs: Any, params: Any) -> None:
    if not isinstance(params, dict):
        raise _invalid(f"grid.rows[{idx}].binding.params must be an object")
    for ps in param_specs:
        value = params.get(ps.key)
        if ps.required and (value is None or value == ""):
            raise _invalid(f"grid.rows[{idx}] missing required param: {ps.key}")
        if value is not None and ps.enum_values and str(value) not in ps.enum_values:
            raise _invalid(
                f"grid.rows[{idx}] param {ps.key} must be one of {list(ps.enum_values)}"
            )
