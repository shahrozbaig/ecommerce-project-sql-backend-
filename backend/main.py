"""FastAPI entry point for the E-Commerce Product Management System."""

from __future__ import annotations

import logging
import sys
from contextlib import asynccontextmanager
from pathlib import Path

# Ensure imports work regardless of whether uvicorn is launched from root or backend/
BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import oracledb
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from database import (
    check_database_health,
    close_db_pool,
    get_cors_origins,
    init_db_pool,
)
from routes import router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
)
logger = logging.getLogger("ecommerce.main")

OPENAPI_TAGS = [
    {
        "name": "Products",
        "description": "Create, list, inspect, update, and delete catalog products stored in Oracle Database.",
    },
    {
        "name": "Customers",
        "description": "Register and query e-commerce customers with unique email validation.",
    },
    {
        "name": "Orders",
        "description": (
            "Place transactional customer orders with row-level inventory locking (`SELECT ... FOR UPDATE`) "
            "and automatic stock deduction."
        ),
    },
    {
        "name": "Reports",
        "description": "Real-time Oracle SQL sales analytics and low-stock inventory alerts.",
    },
]


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize and verify the Oracle connection pool on startup and close it on shutdown."""
    init_db_pool()
    health = check_database_health()
    logger.info("Connected to Oracle AI Database (%s).", health["oracle_version"])
    try:
        yield
    finally:
        close_db_pool()


app = FastAPI(
    title="E-Commerce Product Management System API",
    description=(
        "Production-grade REST API powered by **FastAPI** and **Oracle AI Database 26ai Free** (`FREEPDB1`).\n\n"
        "### Key Capabilities\n"
        "- **Products**: Full CRUD with parameterized SQL and inventory constraints.\n"
        "- **Customers**: Customer registration and lookup with duplicate email protection.\n"
        "- **Orders**: ACID transaction processing with `SELECT ... FOR UPDATE` row locking to prevent overselling.\n"
        "- **Reports**: Live revenue analytics and low-stock (`stock < 5`) monitoring."
    ),
    version="1.0.0",
    openapi_tags=OPENAPI_TAGS,
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


@app.exception_handler(oracledb.Error)
async def oracle_exception_handler(_: Request, exc: oracledb.Error) -> JSONResponse:
    """Prevent internal Oracle error details or SQL state from leaking to API clients."""
    logger.exception("Unhandled Oracle database error: %s", exc)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An unexpected database error occurred. Please try again later."},
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(_: Request, exc: Exception) -> JSONResponse:
    """Catch-all handler preventing raw stack traces from reaching frontend users."""
    logger.exception("Unhandled server error: %s", exc)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An internal server error occurred."},
    )


app.include_router(router)
