from __future__ import annotations

from typing import TYPE_CHECKING, Any

from app.config import settings

if TYPE_CHECKING:
    from psycopg_pool import ConnectionPool

_pool: ConnectionPool | None = None


def _import_connection_pool() -> type[ConnectionPool] | None:
    """Import psycopg_pool lazily so stateless MVP mode works without DB drivers."""
    try:
        from psycopg_pool import ConnectionPool as PoolCls

        return PoolCls
    except ImportError:
        return None


def get_postgres_pool() -> ConnectionPool | None:
    """Lazily create a pooled psycopg connection to Neon Lakebase Postgres."""
    global _pool
    if not settings.database_url:
        return None
    if _pool is None:
        pool_cls = _import_connection_pool()
        if pool_cls is None:
            return None
        _pool = pool_cls(
            conninfo=settings.database_url,
            min_size=1,
            max_size=5,
            timeout=10.0,
            max_idle=300.0,
            reconnect_timeout=30.0,
            open=True,
        )
    return _pool


def close_postgres_pool() -> None:
    """Close the Postgres connection pool on application shutdown."""
    global _pool
    if _pool is not None:
        _pool.close()
        _pool = None


def check_postgres_health() -> dict[str, Any]:
    """Execute a lightweight query against Neon Postgres to verify live connectivity."""
    if not settings.database_url:
        return {"connected": False, "database": None, "reason": "DATABASE_URL not set"}

    if _import_connection_pool() is None:
        return {"connected": False, "database": None, "reason": "psycopg_pool not installed"}

    pool = get_postgres_pool()
    if pool is None:
        return {"connected": False, "database": None, "reason": "Postgres pool unavailable"}

    try:
        with pool.connection() as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT current_database(), COUNT(*) FROM information_schema.tables "
                    "WHERE table_schema = 'public' AND table_name LIKE 'damini_%';"
                )
                row = cur.fetchone()
                db_name = str(row[0]) if row else None
                table_count = int(row[1]) if row else 0
                return {
                    "connected": True,
                    "database": db_name,
                    "damini_tables": table_count,
                }
    except Exception as exc:
        return {"connected": False, "database": None, "reason": str(exc)}
