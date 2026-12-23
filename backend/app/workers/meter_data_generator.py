from __future__ import annotations

import hashlib
import random
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

VALID_SCENARIOS = ("normal", "underreporting", "outage", "spike")
DHAKA_TZ = ZoneInfo("Asia/Dhaka")

# Bangladesh monthly seasonal multiplier (Apr-Sep cooling peak, Dec-Feb winter dip)
_SEASONAL_FACTOR: dict[int, float] = {
    1: 0.78,
    2: 0.80,
    3: 0.94,
    4: 1.16,
    5: 1.24,
    6: 1.22,
    7: 1.18,
    8: 1.16,
    9: 1.10,
    10: 0.98,
    11: 0.86,
    12: 0.79,
}

# Diurnal household multiplier by local hour (0..23)
_HOURLY_FACTOR: dict[int, float] = {
    0: 0.55, 1: 0.48, 2: 0.45, 3: 0.44, 4: 0.46, 5: 0.62,
    6: 0.88, 7: 1.12, 8: 1.15, 9: 0.98, 10: 0.92, 11: 0.95,
    12: 1.05, 13: 1.12, 14: 1.18, 15: 1.10, 16: 1.02, 17: 1.08,
    18: 1.32, 19: 1.48, 20: 1.52, 21: 1.42, 22: 1.18, 23: 0.82,
}


@dataclass(frozen=True)
class GeneratedReading:
    meter_id: str
    timestamp_utc: datetime
    interval_kwh: float | None
    power_on: bool
    is_missing: bool
    data_source: str = "SIMULATED"
    scenario: str = "normal"


@dataclass(frozen=True)
class BootstrapMonth:
    meter_id: str
    period_start: date
    period_end: date
    total_kwh: float
    expected_readings: int
    received_readings: int
    completeness_percentage: float
    is_complete: bool = True
    is_projected: bool = False
    data_source: str = "SIMULATED_BOOTSTRAP"


def _deterministic_rng(seed: int, meter_id: str, key: str) -> random.Random:
    digest = hashlib.sha256(f"{seed}:{meter_id}:{key}".encode("utf-8")).hexdigest()
    return random.Random(int(digest[:16], 16))


def floor_to_interval(ts_utc: datetime, interval_minutes: int = 10) -> datetime:
    """Floor a timezone-aware UTC timestamp to its scheduled interval boundary."""
    ts = ts_utc.astimezone(timezone.utc)
    floored_minute = (ts.minute // interval_minutes) * interval_minutes
    return ts.replace(minute=floored_minute, second=0, microsecond=0)


def generate_interval_reading(
    meter_id: str,
    timestamp_utc: datetime,
    scenario: str = "normal",
    *,
    base_monthly_kwh: float = 220.0,
    seed: int = 42,
    interval_minutes: int = 10,
    tz_name: str = "Asia/Dhaka",
) -> GeneratedReading:
    """Generate one realistic, deterministic 10-minute electricity reading."""
    safe_scenario = scenario if scenario in VALID_SCENARIOS else "normal"
    ts_utc = floor_to_interval(timestamp_utc, interval_minutes)
    tz = ZoneInfo(tz_name)
    local_dt = ts_utc.astimezone(tz)

    rng = _deterministic_rng(seed, meter_id, ts_utc.isoformat())

    # Base energy per 10-min slot (~144 slots/day * 30 days = 4320 slots/month)
    slots_per_month = (30 * 24 * 60) / interval_minutes
    base_slot_kwh = base_monthly_kwh / slots_per_month

    hour_mult = _HOURLY_FACTOR.get(local_dt.hour, 1.0)
    season_mult = _SEASONAL_FACTOR.get(local_dt.month, 1.0)
    # Bangladesh weekend is Friday & Saturday (weekday 4 and 5)
    weekend_mult = 1.08 if local_dt.weekday() in (4, 5) else 1.0
    noise = rng.uniform(0.84, 1.16)

    # Small chance of missing telemetry (kept distinct from 0.0 outage reading)
    if rng.random() < 0.004:
        return GeneratedReading(
            meter_id=meter_id,
            timestamp_utc=ts_utc,
            interval_kwh=None,
            power_on=True,
            is_missing=True,
            data_source="SIMULATED",
            scenario=safe_scenario,
        )

    kwh = base_slot_kwh * hour_mult * season_mult * weekend_mult * noise
    power_on = True

    if safe_scenario == "outage":
        # Periodic load shedding blocks (valid 0.0 kWh, power_on=False)
        if local_dt.hour in (13, 14, 21) and local_dt.day % 3 == 0:
            kwh = 0.0
            power_on = False
    elif safe_scenario == "underreporting":
        # Sustained downward shift (~35-45% of expected usage)
        kwh *= rng.uniform(0.32, 0.44)
    elif safe_scenario == "spike":
        # Occasional pronounced upward surge (for analytics; model not validated for tapping)
        if local_dt.hour in (18, 19, 20, 21, 22):
            kwh *= rng.uniform(2.2, 3.0)

    kwh = max(0.0, round(kwh, 5))
    return GeneratedReading(
        meter_id=meter_id,
        timestamp_utc=ts_utc,
        interval_kwh=kwh,
        power_on=power_on,
        is_missing=False,
        data_source="SIMULATED",
        scenario=safe_scenario,
    )


def _month_end(year: int, month: int) -> date:
    if month == 12:
        return date(year, 12, 31)
    return date(year, month + 1, 1) - timedelta(days=1)


def generate_historical_bootstrap(
    meter_id: str,
    scenario: str = "normal",
    *,
    reference_utc: datetime | None = None,
    base_monthly_kwh: float = 220.0,
    seed: int = 42,
    interval_minutes: int = 10,
    tz_name: str = "Asia/Dhaka",
    months_count: int = 12,
) -> list[BootstrapMonth]:
    """Generate 12 completed historical monthly totals prior to the current local month."""
    safe_scenario = scenario if scenario in VALID_SCENARIOS else "normal"
    ref = (reference_utc or datetime.now(timezone.utc)).astimezone(ZoneInfo(tz_name))

    # Build chronological list of `months_count` completed months ending last month
    year, month = ref.year, ref.month
    periods: list[tuple[int, int]] = []
    for _ in range(months_count):
        month -= 1
        if month == 0:
            month = 12
            year -= 1
        periods.append((year, month))
    periods.reverse()

    out: list[BootstrapMonth] = []
    for idx, (y, m) in enumerate(periods):
        rng = _deterministic_rng(seed, meter_id, f"bootstrap:{y}-{m:02d}")
        p_start = date(y, m, 1)
        p_end = _month_end(y, m)
        days = (p_end - p_start).days + 1
        expected = int(days * (24 * 60 // interval_minutes))

        total = base_monthly_kwh * _SEASONAL_FACTOR.get(m, 1.0) * rng.uniform(0.92, 1.08)

        if safe_scenario == "underreporting" and idx >= months_count - 4:
            # Sustained abnormal drop across the most recent 4 completed months
            total *= rng.uniform(0.28, 0.40)
        elif safe_scenario == "outage" and idx in (2, 3, 7, 8):
            # Intermittent sharp dips resembling extended outage/vacancy
            total *= rng.uniform(0.05, 0.15)
        elif safe_scenario == "spike" and idx >= months_count - 3:
            total *= rng.uniform(1.85, 2.35)

        out.append(
            BootstrapMonth(
                meter_id=meter_id,
                period_start=p_start,
                period_end=p_end,
                total_kwh=round(max(0.0, total), 2),
                expected_readings=expected,
                received_readings=expected,
                completeness_percentage=100.0,
                is_complete=True,
                is_projected=False,
                data_source="SIMULATED_BOOTSTRAP",
            )
        )
    return out
