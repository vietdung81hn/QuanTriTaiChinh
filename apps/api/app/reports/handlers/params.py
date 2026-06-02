from __future__ import annotations

from dataclasses import dataclass
from enum import Enum


class ParamType(str, Enum):
    STRING = "string"
    ACCOUNT_PATTERN = "account_pattern"
    ENUM = "enum"
    INT = "int"
    BOOL = "bool"
    OBJECT_REF = "object_ref"


class AggregateFunc(str, Enum):
    SUM = "SUM"
    COUNT = "COUNT"
    AVG = "AVG"
    MIN = "MIN"
    MAX = "MAX"


@dataclass(frozen=True)
class ParamSpec:
    """A typed parameter a handler accepts in BASIC binding mode."""

    key: str
    label: str
    type: ParamType
    required: bool = False
    enum_values: tuple[str, ...] = ()
    default: object = None


@dataclass(frozen=True)
class FilterDimension:
    """A whitelisted column a handler exposes for ADVANCED condition building.

    `column` is the real SQL column name and is the ONLY source of an SQL
    identifier — never a user-supplied string.
    """

    key: str
    label: str
    column: str
    type: ParamType
    like_allowed: bool = False


@dataclass(frozen=True)
class MeasureSpec:
    """A whitelisted numeric expression a handler may aggregate in ADVANCED mode."""

    key: str
    label: str
    expression: str


@dataclass(frozen=True)
class PeriodRange:
    start_year: int
    start_month: int
    end_year: int
    end_month: int

    def periods(self) -> list[tuple[int, int]]:
        out: list[tuple[int, int]] = []
        y, m = self.start_year, self.start_month
        while (y, m) <= (self.end_year, self.end_month):
            out.append((y, m))
            m += 1
            if m > 12:
                m = 1
                y += 1
        return out

    def years(self) -> list[int]:
        return sorted({y for y, _ in self.periods()})

    def contains(self, year: int, month: int) -> bool:
        return (self.start_year, self.start_month) <= (year, month) <= (self.end_year, self.end_month)
