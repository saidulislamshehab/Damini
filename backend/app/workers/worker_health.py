from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any

# Stable 64-bit advisory lock key for single-worker coordination
SIMULATION_LOCK_ID = 7492018432
WORKER_NAME = "damini-sim-worker"


def try_acquire_worker_lock(conn: Any) -> bool:
    """Attempt a non-blocking PostgreSQL session advisory lock."""
    with conn.cursor() as cur:
        cur.execute("SELECT pg_try_advisory_lock(%s)", (SIMULATION_LOCK_ID,))
        row = cur.fetchone()
        return bool(row and row[0])


def release_worker_lock(conn: Any) -> None:
    """Release the PostgreSQL advisory lock cleanly."""
    with conn.cursor() as cur:
        cur.execute("SELECT pg_advisory_unlock(%s)", (SIMULATION_LOCK_ID,))


def record_worker_heartbeat(
    conn: Any,
    *,
    status: str,
    interval_minutes: int = 10,
    last_tick_at: datetime | None = None,
    last_inference_at: datetime | None = None,
    last_error: str | None = None,
    readings_delta: int = 0,
    inferences_delta: int = 0,
    ticks_delta: int = 0,
) -> None:
    """Persist worker heartbeat and counters in damini_worker_status."""
    now = datetime.now(timezone.utc)
    next_tick = now + timedelta(minutes=interval_minutes)
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO damini_worker_status (
              worker_name, status, last_heartbeat_at, last_tick_at, next_tick_at,
              last_inference_at, last_error, ticks_completed, readings_generated,
              inferences_completed, updated_at
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (worker_name) DO UPDATE SET
              status = EXCLUDED.status,
              last_heartbeat_at = EXCLUDED.last_heartbeat_at,
              last_tick_at = COALESCE(EXCLUDED.last_tick_at, damini_worker_status.last_tick_at),
              next_tick_at = EXCLUDED.next_tick_at,
              last_inference_at = COALESCE(EXCLUDED.last_inference_at, damini_worker_status.last_inference_at),
              last_error = EXCLUDED.last_error,
              ticks_completed = damini_worker_status.ticks_completed + EXCLUDED.ticks_completed,
              readings_generated = damini_worker_status.readings_generated + EXCLUDED.readings_generated,
              inferences_completed = damini_worker_status.inferences_completed + EXCLUDED.inferences_completed,
              updated_at = EXCLUDED.updated_at
            """,
            (
                WORKER_NAME,
                status,
                now,
                last_tick_at,
                next_tick,
                last_inference_at,
                (last_error or "")[:500] or None,
                ticks_delta,
                readings_delta,
                inferences_delta,
                now,
            ),
        )
    conn.commit()
