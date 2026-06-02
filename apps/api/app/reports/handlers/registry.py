from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal
from typing import Any, Callable, Iterable, Literal

from app.reports.handlers.params import (
    AggregateFunc,
    FilterDimension,
    MeasureSpec,
    ParamSpec,
    PeriodRange,
)

# A handler returns {period_key: amount} where period_key = year * 100 + month.
HandlerFn = Callable[[Any, dict[str, Any], PeriodRange], dict[int, Decimal]]
AdvancedHandlerFn = Callable[[Any, "HandlerSpec", dict[str, Any], PeriodRange], dict[int, Decimal]]


@dataclass(frozen=True)
class HandlerSpec:
    key: str
    name: str
    required_permission: str
    fn: HandlerFn
    advanced_fn: AdvancedHandlerFn | None = None
    param_specs: tuple[ParamSpec, ...] = ()
    dimensions: tuple[FilterDimension, ...] = ()
    aggregates: tuple[AggregateFunc, ...] = ()
    measures: tuple[MeasureSpec, ...] = ()
    source: Literal["sqlserver"] = "sqlserver"


REGISTRY: dict[str, HandlerSpec] = {}


def register(
    *,
    key: str,
    name: str,
    required_permission: str,
    advanced_fn: AdvancedHandlerFn | None = None,
    param_specs: Iterable[ParamSpec] = (),
    dimensions: Iterable[FilterDimension] = (),
    aggregates: Iterable[AggregateFunc] = (),
    measures: Iterable[MeasureSpec] = (),
    source: Literal["sqlserver"] = "sqlserver",
) -> Callable[[HandlerFn], HandlerFn]:
    """Decorator that registers the decorated function as a dataset handler."""

    def decorator(fn: HandlerFn) -> HandlerFn:
        if key in REGISTRY:
            raise ValueError(f"Duplicate handler_key: {key}")
        REGISTRY[key] = HandlerSpec(
            key=key,
            name=name,
            required_permission=required_permission,
            fn=fn,
            advanced_fn=advanced_fn,
            param_specs=tuple(param_specs),
            dimensions=tuple(dimensions),
            aggregates=tuple(aggregates),
            measures=tuple(measures),
            source=source,
        )
        return fn

    return decorator


def get_handler(key: str) -> HandlerSpec | None:
    return REGISTRY.get(key)


def list_specs() -> list[HandlerSpec]:
    return sorted(REGISTRY.values(), key=lambda spec: spec.key)
