"""Dataset handler registry for the report template builder.

Importing this package populates ``REGISTRY`` via the ``@register`` side effects
of each ``builtin_*`` module. ``app.main`` imports it once at startup.
"""

from app.reports.handlers import builtin_cashflow, builtin_ledger, builtin_listitem  # noqa: F401  (registration side effect)
from app.reports.handlers.registry import REGISTRY, get_handler, list_specs

__all__ = ["REGISTRY", "get_handler", "list_specs"]
