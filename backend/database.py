"""Oracle AI Database 26ai Free connection pool and transaction management."""

from __future__ import annotations

import logging
import os
from contextlib import contextmanager
from pathlib import Path
from typing import Generator

import oracledb
from dotenv import load_dotenv

logger = logging.getLogger("ecommerce.database")

ENV_PATH = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=ENV_PATH, override=False)

_pool: oracledb.ConnectionPool | None = None


def get_db_settings() -> dict[str, str | int]:
    """Load and validate Oracle connection parameters from environment variables."""
    user = os.getenv("DB_USER", "").strip()
    password = os.getenv("DB_PASSWORD", "")
    host = os.getenv("DB_HOST", "localhost").strip()
    port_raw = os.getenv("DB_PORT", "1521").strip()
    service = os.getenv("DB_SERVICE", "FREEPDB1").strip()

    if not user or not password:
        raise RuntimeError(
            "Database credentials are not configured. Set DB_USER and DB_PASSWORD in backend/.env."
        )

    try:
        port = int(port_raw)
    except ValueError as exc:
        raise RuntimeError("DB_PORT must be a valid integer.") from exc

    return {
        "user": user,
        "password": password,
        "host": host,
        "port": port,
        "service": service,
        "dsn": f"{host}:{port}/{service}",
    }


def get_cors_origins() -> list[str]:
    """Return explicit list of allowed CORS origins from environment configuration."""
    raw = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000",
    )
    origins = [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip() and origin.strip() != "*"]
    return origins or ["http://localhost:5173", "http://127.0.0.1:5173"]


def init_db_pool() -> oracledb.ConnectionPool:
    """Initialize the Oracle connection pool if not already created."""
    global _pool
    if _pool is not None:
        return _pool

    settings = get_db_settings()
    logger.info(
        "Initializing Oracle connection pool for user '%s' at '%s'",
        settings["user"],
        settings["dsn"],
    )
    _pool = oracledb.create_pool(
        user=str(settings["user"]),
        password=str(settings["password"]),
        dsn=str(settings["dsn"]),
        min=1,
        max=10,
        increment=1,
    )
    return _pool


def close_db_pool() -> None:
    """Gracefully close the Oracle connection pool."""
    global _pool
    if _pool is not None:
        logger.info("Closing Oracle connection pool.")
        _pool.close(force=False)
        _pool = None


@contextmanager
def get_db_connection() -> Generator[oracledb.Connection, None, None]:
    """Acquire a pooled Oracle connection with explicit transaction rollback on error."""
    pool = init_db_pool()
    conn = pool.acquire()
    conn.autocommit = False
    try:
        yield conn
    except Exception:
        try:
            conn.rollback()
        except oracledb.Error:
            logger.exception("Error while rolling back Oracle transaction.")
        raise
    finally:
        pool.release(conn)


def get_db() -> Generator[oracledb.Connection, None, None]:
    """FastAPI dependency yielding a managed Oracle database connection."""
    with get_db_connection() as conn:
        yield conn


def check_database_health() -> dict[str, str]:
    """Verify connectivity against Oracle Database without exposing sensitive details."""
    with get_db_connection() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT 'OK' FROM DUAL")
            row = cur.fetchone()
            status = row[0] if row else "UNKNOWN"
        return {
            "database": "connected" if status == "OK" else "degraded",
            "oracle_version": str(conn.version),
        }
