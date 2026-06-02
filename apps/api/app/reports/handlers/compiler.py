from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from app.core.errors import AppError
from app.reports.handlers.params import AggregateFunc
from app.reports.handlers.registry import HandlerSpec

_BOOL_OPS = {"AND", "OR"}
_LEAF_OPS = {"eq", "like", "in", "between", "gte", "lte"}
_MAX_IN_VALUES = 100


@dataclass(frozen=True)
class CompiledCondition:
    where_sql: str
    params: list[Any]
    measure_sql: str
    aggregate: str


def validate(spec: HandlerSpec, conditions: Any) -> None:
    compile(spec, conditions)


def compile(spec: HandlerSpec, conditions: Any) -> CompiledCondition:
    if not isinstance(conditions, dict):
        raise _invalid("advanced conditions must be an object")
    if not spec.dimensions:
        raise _invalid(f"handler {spec.key} does not expose advanced dimensions")

    aggregate = conditions.get("aggregate")
    aggregate_values = {agg.value for agg in spec.aggregates}
    if aggregate not in aggregate_values:
        raise _invalid(f"aggregate must be one of {sorted(aggregate_values)}")

    measure_key = conditions.get("measure_column")
    measure_by_key = {m.key: m for m in spec.measures}
    if aggregate == AggregateFunc.COUNT.value:
        measure_sql = "COUNT(*)"
    else:
        measure = measure_by_key.get(measure_key)
        if measure is None:
            raise _invalid(f"measure_column must be one of {sorted(measure_by_key)}")
        measure_sql = f"{aggregate}({measure.expression})"

    where_sql, params = _compile_node(spec, conditions)
    return CompiledCondition(
        where_sql=where_sql,
        params=params,
        measure_sql=measure_sql,
        aggregate=aggregate,
    )


def _compile_node(spec: HandlerSpec, node: Any) -> tuple[str, list[Any]]:
    if not isinstance(node, dict):
        raise _invalid("condition node must be an object")

    if "op" in node:
        op = str(node.get("op", "")).upper()
        if op not in _BOOL_OPS:
            raise _invalid("condition op must be AND or OR")
        children = node.get("conditions")
        if not isinstance(children, list) or not children:
            raise _invalid("condition group requires a non-empty conditions array")
        parts: list[str] = []
        params: list[Any] = []
        for child in children:
            sql, child_params = _compile_node(spec, child)
            parts.append(f"({sql})")
            params.extend(child_params)
        return f" {op} ".join(parts), params

    return _compile_leaf(spec, node)


def _compile_leaf(spec: HandlerSpec, node: dict[str, Any]) -> tuple[str, list[Any]]:
    dimension_key = node.get("dimension")
    dimension = {dim.key: dim for dim in spec.dimensions}.get(dimension_key)
    if dimension is None:
        raise _invalid(f"unknown dimension: {dimension_key!r}")

    operator = node.get("operator")
    if operator not in _LEAF_OPS:
        raise _invalid(f"unsupported operator: {operator!r}")
    if operator == "like" and not dimension.like_allowed:
        raise _invalid(f"dimension {dimension.key} does not allow LIKE")

    value = node.get("value")
    column = dimension.column
    if operator == "eq":
        return f"{column} = ?", [value]
    if operator == "like":
        if not isinstance(value, str):
            raise _invalid(f"like operator requires a string value, got {type(value).__name__!r}")
        return f"{column} LIKE ?", [f"{value}%"]
    if operator == "gte":
        return f"{column} >= ?", [value]
    if operator == "lte":
        return f"{column} <= ?", [value]
    if operator == "between":
        if not isinstance(value, list) or len(value) != 2:
            raise _invalid("between operator requires [from, to]")
        return f"{column} BETWEEN ? AND ?", [value[0], value[1]]
    if operator == "in":
        if not isinstance(value, list) or not value:
            raise _invalid("in operator requires a non-empty list")
        if len(value) > _MAX_IN_VALUES:
            raise _invalid(f"in operator supports at most {_MAX_IN_VALUES} values")
        return f"{column} IN ({', '.join('?' for _ in value)})", list(value)

    raise _invalid(f"unsupported operator: {operator!r}")


def _invalid(message: str) -> AppError:
    return AppError(message, code="report_advanced_condition_invalid")
