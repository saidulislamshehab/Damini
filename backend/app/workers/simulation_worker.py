"""Dedicated Damini 10-minute electricity simulation & XGBoost/SHAP worker.

Usage:
  python -m app.workers.simulation_worker --once   # Run one cycle and exit
  python -m app.workers.simulation_worker          # Run continuously every 10 minutes
"""

from __future__ import annotations

import argparse
import json
import logging
import signal
import time
import uuid
from datetime import datetime, timezone
from typing import Any

from app.config import settings
from app.db.postgres import get_postgres_pool
from app.ml.model_service import run_bill_model_inference
from app.workers.meter_data_generator import (
    floor_to_interval,
    generate_historical_bootstrap,
    generate_interval_reading,
)
from app.workers.monthly_aggregator import (
    build_rolling_twelve_month_window,
    expected_readings_in_month,
    month_bounds_local,
)
from app.workers.worker_health import (
    record_worker_heartbeat,
    release_worker_lock,
    try_acquire_worker_lock,
)

logger = logging.getLogger("damini.sim_worker")
_STOP_REQUESTED = False

DEFAULT_DEMO_METERS = (
    ("demo-sim-normal", "demo-system", "Demo Normal Household", "DESCO", "normal"),
    ("demo-sim-underreport", "demo-system", "Demo Drop-Pattern Meter", "DPDC", "underreporting"),
    ("demo-sim-outage", "demo-system", "Demo Outage-Prone Meter", "NESCO", "outage"),
)


def _handle_signal(_signum: int, _frame: Any) -> None:
    global _STOP_REQUESTED
    _STOP_REQUESTED = True
    logger.info("Shutdown signal received; stopping simulation worker gracefully.")


def _ensure_demo_meters(conn: Any) -> None:
    """Create designated demo simulated meters idempotently if none exist."""
    now_iso = datetime.now(timezone.utc).isoformat()
    with conn.cursor() as cur:
        cur.execute("SELECT COUNT(*) FROM damini_meters WHERE is_simulated = TRUE")
        count = int(cur.fetchone()[0])
        if count > 0:
            return
        for meter_id, user_id, label, utility, scenario in DEFAULT_DEMO_METERS:
            cur.execute(
                """
                INSERT INTO damini_meters (
                  id, user_id, label, meter_type, utility, appliances,
                  meter_number, is_primary, is_simulated, simulation_scenario,
                  simulation_bootstrapped, created_at, updated_at
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, TRUE, %s, FALSE, %s, %s)
                ON CONFLICT (id) DO NOTHING
                """,
                (
                    meter_id,
                    user_id,
                    label,
                    "Prepaid Smart",
                    utility,
                    "Simulated residential load (demo only)",
                    f"SIM-{meter_id.upper()}",
                    meter_id == "demo-sim-normal",
                    scenario,
                    now_iso,
                    now_iso,
                ),
            )
    conn.commit()


def _bootstrap_meter_if_needed(
    conn: Any,
    meter_id: str,
    user_id: str,
    scenario: str,
    ref_utc: datetime,
) -> bool:
    """Idempotently bootstrap 12 completed historical months for a simulated meter."""
    with conn.cursor() as cur:
        cur.execute(
            "SELECT simulation_bootstrapped FROM damini_meters WHERE id = %s",
            (meter_id,),
        )
        row = cur.fetchone()
        if row and row[0]:
            return False

        months = generate_historical_bootstrap(
            meter_id=meter_id,
            scenario=scenario,
            reference_utc=ref_utc,
            seed=settings.simulation_seed,
            interval_minutes=settings.simulation_interval_minutes,
            tz_name=settings.simulation_timezone,
        )
        for m in months:
            agg_id = f"agg_{meter_id}_{m.period_start.isoformat()}"
            cur.execute(
                """
                INSERT INTO damini_monthly_aggregates (
                  id, user_id, meter_id, period_start, period_end, total_kwh,
                  expected_readings, received_readings, completeness_percentage,
                  is_complete, is_projected, data_source
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (meter_id, period_start) DO NOTHING
                """,
                (
                    agg_id,
                    user_id,
                    meter_id,
                    m.period_start,
                    m.period_end,
                    m.total_kwh,
                    m.expected_readings,
                    m.received_readings,
                    m.completeness_percentage,
                    m.is_complete,
                    m.is_projected,
                    m.data_source,
                ),
            )
        cur.execute(
            "UPDATE damini_meters SET simulation_bootstrapped = TRUE WHERE id = %s",
            (meter_id,),
        )
    conn.commit()
    return True


def _persist_reading_and_aggregate(
    conn: Any,
    meter_id: str,
    user_id: str,
    scenario: str,
    slot_utc: datetime,
) -> tuple[bool, dict[str, Any]]:
    """Persist one 10-minute reading idempotently and update current-month aggregate."""
    reading = generate_interval_reading(
        meter_id=meter_id,
        timestamp_utc=slot_utc,
        scenario=scenario,
        seed=settings.simulation_seed,
        interval_minutes=settings.simulation_interval_minutes,
        tz_name=settings.simulation_timezone,
    )
    reading_id = f"rd_{meter_id}_{int(reading.timestamp_utc.timestamp())}"

    p_start, p_end, elapsed_days = month_bounds_local(
        reading.timestamp_utc, settings.simulation_timezone
    )
    expected_total = expected_readings_in_month(p_start, settings.simulation_interval_minutes)

    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO damini_meter_readings (
              id, user_id, meter_id, timestamp_utc, interval_kwh,
              power_on, is_missing, data_source, scenario
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (meter_id, timestamp_utc) DO NOTHING
            RETURNING id
            """,
            (
                reading_id,
                user_id,
                meter_id,
                reading.timestamp_utc,
                reading.interval_kwh,
                reading.power_on,
                reading.is_missing,
                reading.data_source,
                reading.scenario,
            ),
        )
        inserted = cur.fetchone() is not None

        # Aggregate current month readings in UTC matching Asia/Dhaka date range
        cur.execute(
            """
            SELECT
              COALESCE(SUM(interval_kwh), 0.0),
              COUNT(*) FILTER (WHERE is_missing = FALSE AND interval_kwh IS NOT NULL)
            FROM damini_meter_readings
            WHERE meter_id = %s
              AND (timestamp_utc AT TIME ZONE %s)::date >= %s
              AND (timestamp_utc AT TIME ZONE %s)::date <= %s
            """,
            (meter_id, settings.simulation_timezone, p_start, settings.simulation_timezone, p_end),
        )
        observed_kwh, received_count = cur.fetchone()
        observed_kwh = float(observed_kwh or 0.0)
        received_count = int(received_count or 0)
        completeness = min(100.0, round((received_count / max(1, expected_total)) * 100.0, 2))

        agg_id = f"agg_{meter_id}_{p_start.isoformat()}"
        cur.execute(
            """
            INSERT INTO damini_monthly_aggregates (
              id, user_id, meter_id, period_start, period_end, total_kwh,
              expected_readings, received_readings, completeness_percentage,
              is_complete, is_projected, data_source, updated_at
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, FALSE, TRUE, 'SIMULATED', NOW())
            ON CONFLICT (meter_id, period_start) DO UPDATE SET
              total_kwh = EXCLUDED.total_kwh,
              received_readings = EXCLUDED.received_readings,
              completeness_percentage = EXCLUDED.completeness_percentage,
              updated_at = NOW()
            """,
            (
                agg_id,
                user_id,
                meter_id,
                p_start,
                p_end,
                round(observed_kwh, 4),
                expected_total,
                received_count,
                completeness,
            ),
        )
    conn.commit()
    return inserted, {
        "period_start": p_start,
        "observed_kwh": observed_kwh,
        "received": received_count,
        "expected": expected_total,
        "elapsed_days": elapsed_days,
    }


def _maybe_create_episode_report(
    conn: Any,
    user_id: str,
    meter_id: str,
    meter_label: str,
    analysis_id: str,
    risk_band: str,
    classification: str,
    summary: str,
    reasons: list[dict[str, Any]],
    notes: list[dict[str, Any]],
    months: list[str],
    values: list[float],
    peer_ref: list[float],
    data_completeness: float,
    is_provisional: bool,
) -> None:
    """Create a deduplicated report & notification only on meaningful risk transitions."""
    if risk_band not in ("moderate", "high"):
        return

    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT risk_band FROM damini_analyses
            WHERE meter_id = %s AND id <> %s AND inference_status = 'completed'
            ORDER BY created_at DESC LIMIT 1
            """,
            (meter_id, analysis_id),
        )
        prev = cur.fetchone()
        prev_band = prev[0] if prev else None
        if prev_band == risk_band:
            return  # Avoid duplicate alert reports during identical consecutive runs

        report_id = f"rep_sim_{uuid.uuid4().hex[:8]}"
        created_date = datetime.now(timezone.utc).date().isoformat()
        title = f"[Simulated] {risk_band.title()} Risk Check — {meter_label}"
        series = [
            {
                "date": m,
                "kwh": round(float(v), 2),
                "baseline": round(float(p), 2),
                "flagged": risk_band == "high",
            }
            for m, v, p in zip(months, values, peer_ref)
        ]
        scenario_json = {
            "id": "drop" if classification == "suspicious" else "normal",
            "label": f"Automated XGBoost + SHAP ({meter_label})",
            "statusLabel": f"{risk_band.title()} Pattern Risk" + (" (Provisional)" if is_provisional else ""),
            "statusTone": "caution" if risk_band in ("moderate", "high") else "normal",
            "assessmentNote": f"SIMULATED DATA • {settings.ml_model_version}",
            "completenessPct": f"{data_completeness:.1f}%",
            "monthlyTotalKwh": f"{sum(values):.1f} kWh",
            "dailyAverageKwh": f"{(sum(values) / 365.0):.1f} kWh/day",
            "flaggedWindow": months[-1] if months else "None",
            "summary": summary,
            "series": series,
            "factors": reasons,
            "alternatives": [
                "Simulated data — demo mode only.",
                "Seasonal appliance shifts, travel, or local outages can cause similar patterns.",
            ],
            "verificationSteps": [
                "Cross-check against logged vacation or outage events.",
                "Compare physical meter LCD readings against monthly bills.",
            ],
        }
        cur.execute(
            """
            INSERT INTO damini_reports (
              id, user_id, title, created_at, source_name, scenario_json,
              meter_id, analysis_source, risk_category, model_version, status, updated_at
            )
            VALUES (%s, %s, %s, %s, %s, %s::jsonb, %s, 'simulated', %s, %s, 'needs_review', %s)
            """,
            (
                report_id,
                user_id,
                title,
                created_date,
                f"SIMULATED:{meter_id}",
                json.dumps(scenario_json),
                meter_id,
                "caution",
                settings.ml_model_version,
                datetime.now(timezone.utc).isoformat(),
            ),
        )
        ntf_id = f"ntf_{uuid.uuid4().hex[:10]}"
        cur.execute(
            """
            INSERT INTO damini_notifications (
              id, user_id, type, title, message, link, is_read, created_at
            )
            VALUES (%s, %s, 'review_required', %s, %s, %s, FALSE, %s)
            """,
            (
                ntf_id,
                user_id,
                title,
                summary[:220],
                f"/dashboard/reports/{report_id}",
                datetime.now(timezone.utc).isoformat(),
            ),
        )
    conn.commit()


def _ensure_user_simulated_meters(conn: Any) -> None:
    """Ensure every user profile has a designated simulated meter for 10-min live ML ticks."""
    now_iso = datetime.now(timezone.utc).isoformat()
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT p.user_id, p.name, p.utility, p.meter_number
            FROM damini_profiles p
            WHERE NOT EXISTS (
              SELECT 1 FROM damini_meters m
              WHERE m.user_id = p.user_id AND m.is_simulated = TRUE
            )
            """
        )
        missing_users = cur.fetchall()
        for user_id, name, utility, meter_number in missing_users:
            safe_uid = str(user_id).strip()
            if not safe_uid:
                continue
            meter_id = f"sim_{safe_uid[:12]}"
            label = f"{(name or 'Household').strip()}'s Live Simulated Meter"
            cur.execute(
                """
                INSERT INTO damini_meters (
                  id, user_id, label, meter_type, utility, appliances,
                  meter_number, is_primary, is_simulated, simulation_scenario,
                  simulation_bootstrapped, created_at, updated_at
                )
                VALUES (%s, %s, %s, %s, %s, %s, %s, TRUE, TRUE, 'normal', FALSE, %s, %s)
                ON CONFLICT (id) DO NOTHING
                """,
                (
                    meter_id,
                    safe_uid,
                    label[:120],
                    "Prepaid Smart",
                    (utility or "DESCO").strip()[:60],
                    "Simulated residential load (10-min live ML feed)",
                    (meter_number or f"SIM-{safe_uid[:8].upper()}")[:80],
                    now_iso,
                    now_iso,
                ),
            )
    conn.commit()


def run_simulation_tick(*, reference_utc: datetime | None = None) -> dict[str, Any]:
    """Execute one full idempotent simulation + XGBoost/SHAP inference tick."""
    pool = get_postgres_pool()
    if pool is None:
        return {"ok": False, "error": "DATABASE_URL is not configured."}

    now_utc = floor_to_interval(
        reference_utc or datetime.now(timezone.utc),
        settings.simulation_interval_minutes,
    )
    readings_inserted = 0
    inferences_done = 0
    last_inference_at: datetime | None = None
    errors: list[str] = []

    with pool.connection() as conn:
        if not try_acquire_worker_lock(conn):
            logger.info("Another simulation worker holds the advisory lock; skipping tick.")
            return {"ok": True, "skipped": True, "reason": "lock_held"}

        try:
            _ensure_demo_meters(conn)
            _ensure_user_simulated_meters(conn)
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT id, user_id, label, simulation_scenario
                    FROM damini_meters
                    WHERE is_simulated = TRUE
                    ORDER BY created_at ASC
                    """
                )
                sim_meters = cur.fetchall()

            for meter_id, user_id, meter_label, scenario in sim_meters:
                try:
                    _bootstrap_meter_if_needed(conn, meter_id, user_id, scenario, now_utc)
                    inserted, cur_agg = _persist_reading_and_aggregate(
                        conn, meter_id, user_id, scenario, now_utc
                    )
                    if inserted:
                        readings_inserted += 1

                    # Fetch completed historical months (outside DB transaction during inference)
                    with conn.cursor() as cur:
                        cur.execute(
                            """
                            SELECT period_start, total_kwh
                            FROM damini_monthly_aggregates
                            WHERE meter_id = %s AND is_complete = TRUE
                            ORDER BY period_start ASC
                            """,
                            (meter_id,),
                        )
                        completed = [(row[0], float(row[1])) for row in cur.fetchall()]

                    window = build_rolling_twelve_month_window(
                        completed_months=completed,
                        current_month_start=cur_agg["period_start"],
                        current_month_observed_kwh=cur_agg["observed_kwh"],
                        current_month_received=cur_agg["received"],
                        current_month_expected=cur_agg["expected"],
                        current_elapsed_days=cur_agg["elapsed_days"],
                        min_projection_days=settings.ml_min_projection_days,
                        min_completeness_pct=settings.ml_minimum_data_completeness,
                    )

                    if not window.eligible:
                        continue

                    result = run_bill_model_inference(
                        months=window.monthly_values,
                        month_labels=window.month_labels,
                        data_source="SIMULATED",
                        is_provisional=window.is_provisional,
                        data_completeness=window.data_completeness,
                    )
                    analysis_id = f"an_{uuid.uuid4().hex[:10]}"
                    with conn.cursor() as cur:
                        cur.execute(
                            """
                            INSERT INTO damini_analyses (
                              id, user_id, meter_id, model_version, artifact_version,
                              feature_version, input_window_start, input_window_end,
                              monthly_input, month_labels, risk_band, classification,
                              summary, reasons, notes, peer_reference,
                              data_completeness, is_provisional, inference_status,
                              explanation_status, source_type, processing_metadata
                            )
                            VALUES (
                              %s, %s, %s, %s, %s, %s, %s, %s,
                              %s::jsonb, %s::jsonb, %s, %s, %s,
                              %s::jsonb, %s::jsonb, %s::jsonb,
                              %s, %s, %s, %s, 'SIMULATED', %s::jsonb
                            )
                            """,
                            (
                                analysis_id,
                                user_id,
                                meter_id,
                                result.model_version,
                                result.model_version,
                                result.feature_version,
                                window.period_start,
                                window.period_end,
                                json.dumps(window.monthly_values),
                                json.dumps(window.month_labels),
                                result.risk_band,
                                result.classification,
                                result.summary,
                                json.dumps(result.top_factors or []),
                                json.dumps(result.rule_notes or []),
                                json.dumps(result.peer_reference or []),
                                result.data_completeness,
                                result.is_provisional,
                                result.inference_status,
                                result.explanation_status,
                                json.dumps(
                                    {
                                        "projection_method": window.projection_method,
                                        "tick_utc": now_utc.isoformat(),
                                    }
                                ),
                            ),
                        )
                    conn.commit()

                    if result.inference_status == "completed" and result.risk_band:
                        inferences_done += 1
                        last_inference_at = datetime.now(timezone.utc)
                        _maybe_create_episode_report(
                            conn=conn,
                            user_id=user_id,
                            meter_id=meter_id,
                            meter_label=meter_label,
                            analysis_id=analysis_id,
                            risk_band=result.risk_band,
                            classification=result.classification or "normal",
                            summary=result.summary,
                            reasons=result.top_factors or [],
                            notes=result.rule_notes or [],
                            months=result.months or window.month_labels,
                            values=result.values or window.monthly_values,
                            peer_ref=result.peer_reference or [],
                            data_completeness=result.data_completeness,
                            is_provisional=result.is_provisional,
                        )
                except Exception as exc:
                    conn.rollback()
                    logger.exception("Simulation error for meter %s", meter_id)
                    errors.append(f"{meter_id}: {exc}")

            record_worker_heartbeat(
                conn,
                status="degraded" if errors else "healthy",
                interval_minutes=settings.simulation_interval_minutes,
                last_tick_at=now_utc,
                last_inference_at=last_inference_at,
                last_error="; ".join(errors) if errors else None,
                readings_delta=readings_inserted,
                inferences_delta=inferences_done,
                ticks_delta=1,
            )
        finally:
            release_worker_lock(conn)

    return {
        "ok": len(errors) == 0,
        "tick_utc": now_utc.isoformat(),
        "readings_inserted": readings_inserted,
        "inferences_completed": inferences_done,
        "errors": errors,
    }


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    parser = argparse.ArgumentParser(description="Damini 10-minute electricity simulation worker")
    parser.add_argument("--once", action="store_true", help="Run a single tick and exit")
    args = parser.parse_args()

    signal.signal(signal.SIGINT, _handle_signal)
    signal.signal(signal.SIGTERM, _handle_signal)

    if args.once:
        res = run_simulation_tick()
        logger.info("Single tick result: %s", res)
        return

    interval_seconds = max(60, settings.simulation_interval_minutes * 60)
    logger.info(
        "Starting Damini simulation worker (interval=%sm, timezone=%s).",
        settings.simulation_interval_minutes,
        settings.simulation_timezone,
    )
    while not _STOP_REQUESTED:
        if settings.simulation_enabled:
            res = run_simulation_tick()
            logger.info("Tick finished: %s", res)
        for _ in range(interval_seconds):
            if _STOP_REQUESTED:
                break
            time.sleep(1)


if __name__ == "__main__":
    main()
