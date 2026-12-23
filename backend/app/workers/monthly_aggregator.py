from __future__ import annotations

import calendar
from dataclasses import dataclass
from datetime import date, datetime
from zoneinfo import ZoneInfo


@dataclass(frozen=True)
class MonthlyWindow:
    eligible: bool
    is_provisional: bool
    period_start: date | None
    period_end: date | None
    month_labels: list[str]
    monthly_values: list[float]
    data_completeness: float
    projection_method: str | None = None
    reason: str | None = None


def month_bounds_local(ref_utc: datetime, tz_name: str = "Asia/Dhaka") -> tuple[date, date, int]:
    """Return (first_day, last_day, elapsed_days) in the household local timezone."""
    local_dt = ref_utc.astimezone(ZoneInfo(tz_name))
    last_day_num = calendar.monthrange(local_dt.year, local_dt.month)[1]
    return (
        date(local_dt.year, local_dt.month, 1),
        date(local_dt.year, local_dt.month, last_day_num),
        local_dt.day,
    )


def expected_readings_in_month(period_start: date, interval_minutes: int = 10) -> int:
    days = calendar.monthrange(period_start.year, period_start.month)[1]
    return int(days * (24 * 60 // interval_minutes))


def project_current_month_kwh(
    observed_kwh: float,
    received_readings: int,
    expected_readings_total: int,
    elapsed_days: int,
    *,
    min_days: int = 3,
    min_completeness_pct: float = 50.0,
) -> tuple[float | None, float, str | None]:
    """Project full-month kWh linearly using observed energy and elapsed coverage.

    Returns (projected_kwh_or_None, completeness_pct_of_elapsed, method_or_reason).
    Missing telemetry is NOT filled with zero; completeness is measured against expected slots.
    """
    if expected_readings_total <= 0 or received_readings <= 0:
        return None, 0.0, "insufficient_readings"

    slots_per_day = expected_readings_total / 30.0
    expected_so_far = max(1.0, min(float(expected_readings_total), elapsed_days * slots_per_day))
    elapsed_completeness = min(100.0, round((received_readings / expected_so_far) * 100.0, 2))

    if elapsed_days < min_days:
        return None, elapsed_completeness, f"elapsed_days_below_minimum({elapsed_days}<{min_days})"
    if elapsed_completeness < min_completeness_pct:
        return None, elapsed_completeness, f"completeness_below_minimum({elapsed_completeness}%<{min_completeness_pct}%)"

    # Scale observed energy strictly by valid received readings to avoid zero-imputing missing slots
    projected = (observed_kwh / received_readings) * expected_readings_total
    return round(max(0.0, projected), 2), elapsed_completeness, "linear_observed_rate_v1"


def build_rolling_twelve_month_window(
    completed_months: list[tuple[date, float]],
    *,
    current_month_start: date | None = None,
    current_month_observed_kwh: float | None = None,
    current_month_received: int = 0,
    current_month_expected: int = 0,
    current_elapsed_days: int = 0,
    min_projection_days: int = 3,
    min_completeness_pct: float = 50.0,
) -> MonthlyWindow:
    """Build the exact chronological 12-month window required by the XGBoost model.

    Prefers 11 completed months + 1 projected current month (marked is_provisional=True).
    Falls back to the latest 12 completed months (is_provisional=False) if current month
    is not yet eligible for reliable projection.
    """
    sorted_done = sorted(completed_months, key=lambda x: x[0])

    if (
        current_month_start is not None
        and current_month_observed_kwh is not None
        and len(sorted_done) >= 11
    ):
        projected, completeness, method_or_reason = project_current_month_kwh(
            observed_kwh=current_month_observed_kwh,
            received_readings=current_month_received,
            expected_readings_total=current_month_expected,
            elapsed_days=current_elapsed_days,
            min_days=min_projection_days,
            min_completeness_pct=min_completeness_pct,
        )
        if projected is not None:
            latest_11 = sorted_done[-11:]
            labels = [d.strftime("%Y-%m") for d, _ in latest_11] + [current_month_start.strftime("%Y-%m")]
            values = [round(float(v), 2) for _, v in latest_11] + [projected]
            return MonthlyWindow(
                eligible=True,
                is_provisional=True,
                period_start=latest_11[0][0],
                period_end=current_month_start,
                month_labels=labels,
                monthly_values=values,
                data_completeness=completeness,
                projection_method=method_or_reason,
            )

    if len(sorted_done) >= 12:
        latest_12 = sorted_done[-12:]
        labels = [d.strftime("%Y-%m") for d, _ in latest_12]
        values = [round(float(v), 2) for _, v in latest_12]
        return MonthlyWindow(
            eligible=True,
            is_provisional=False,
            period_start=latest_12[0][0],
            period_end=latest_12[-1][0],
            month_labels=labels,
            monthly_values=values,
            data_completeness=100.0,
            projection_method="completed_12m_actuals",
        )

    return MonthlyWindow(
        eligible=False,
        is_provisional=False,
        period_start=sorted_done[0][0] if sorted_done else None,
        period_end=sorted_done[-1][0] if sorted_done else None,
        month_labels=[],
        monthly_values=[],
        data_completeness=0.0,
        reason=f"Need 12 completed months (or 11 + eligible current month); found {len(sorted_done)}.",
    )
