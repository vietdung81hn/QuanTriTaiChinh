from __future__ import annotations

from decimal import Decimal
from typing import Optional

SCENARIO_FACTORS: dict[str, float] = {
    "safe": 0.90,
    "light_growth": 1.10,
    "aggressive": 1.25,
    "base": 1.00,
}


def _next_year_month(year: int, month: int) -> tuple[int, int]:
    if month == 12:
        return year + 1, 1
    return year, month + 1


def forecast_series(
    history: list[Decimal],
    periods: int,
    scenario: str = "base",
    last_year: int = 2026,
    last_month: int = 5,
) -> list[dict]:
    """
    Fit Holt-Winters ETS to history and forecast `periods` months ahead.
    Returns list of {year, month, value, lower_80, upper_80}.

    Requires len(history) >= 12. Raises ValueError if not enough data.
    """
    if len(history) < 12:
        raise ValueError(f"Need at least 12 months of history, got {len(history)}")

    import numpy as np
    from statsmodels.tsa.holtwinters import ExponentialSmoothing

    factor = SCENARIO_FACTORS.get(scenario, 1.0)
    arr = np.array([float(v) for v in history], dtype=float)

    seasonal_periods = 12 if len(history) >= 24 else None
    seasonal = "add" if seasonal_periods else None
    trend = "add"

    model = ExponentialSmoothing(
        arr,
        trend=trend,
        seasonal=seasonal,
        seasonal_periods=seasonal_periods,
        initialization_method="estimated",
    )
    fit = model.fit(optimized=True, use_brute=False)

    point_forecast = fit.forecast(periods)

    # Bootstrap confidence interval (80%)
    try:
        sim = fit.simulate(periods, repetitions=200, error="add")
        lower_80 = np.quantile(sim, 0.10, axis=1)
        upper_80 = np.quantile(sim, 0.90, axis=1)
    except Exception:
        lower_80 = point_forecast * 0.85
        upper_80 = point_forecast * 1.15

    result = []
    y, m = last_year, last_month
    for i in range(periods):
        y, m = _next_year_month(y, m)
        val = max(0.0, float(point_forecast[i]) * factor)
        result.append({
            "year": y,
            "month": m,
            "value": Decimal(str(round(val, 2))),
            "lower_80": Decimal(str(round(max(0.0, float(lower_80[i]) * factor), 2))),
            "upper_80": Decimal(str(round(float(upper_80[i]) * factor, 2))),
        })
    return result


def forecast_all_scenarios(
    history: list[Decimal],
    periods: int,
    last_year: int,
    last_month: int,
) -> dict[str, list[dict]]:
    """Return forecasts for all 4 scenarios (base, safe, light_growth, aggressive)."""
    results: dict[str, list[dict]] = {}
    for scenario in SCENARIO_FACTORS:
        try:
            results[scenario] = forecast_series(history, periods, scenario, last_year, last_month)
        except ValueError:
            results[scenario] = []
    return results


def classify_bcg(revenue_share_pct: float, yoy_growth_pct: Optional[float]) -> str:
    """Classify an app into BCG matrix quadrant."""
    high_share = revenue_share_pct > 5.0
    high_growth = (yoy_growth_pct or 0.0) > 10.0
    if high_share and high_growth:
        return "star"
    if high_share:
        return "cash_cow"
    if high_growth:
        return "question_mark"
    return "dog"


def kpi_status(kpi_pct: Optional[Decimal]) -> str:
    """Return traffic-light status string from KPI achievement %."""
    if kpi_pct is None:
        return "no_data"
    p = float(kpi_pct)
    if p >= 110:
        return "exceeded"
    if p >= 95:
        return "on_track"
    if p >= 80:
        return "warning"
    return "behind"
