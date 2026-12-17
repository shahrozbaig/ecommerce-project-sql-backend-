"""Oracle database operations for Customer Management."""

from __future__ import annotations

import logging

import oracledb
from fastapi import HTTPException, status

from models.entities import CustomerEntity
from schemas.customer import CustomerCreate

logger = logging.getLogger("ecommerce.services.customers")


def _extract_ora_code(exc: oracledb.Error) -> int | None:
    error_obj = exc.args[0] if exc.args else None
    return getattr(error_obj, "code", None)


def list_customers(
    conn: oracledb.Connection,
    search: str | None = None,
) -> list[CustomerEntity]:
    """Return all customers ordered by ID, with optional search by name or email."""
    params: dict[str, object] = {}
    where_sql = ""
    if search and search.strip():
        where_sql = "WHERE LOWER(name) LIKE :search OR LOWER(email) LIKE :search"
        params["search"] = f"%{search.strip().lower()}%"

    query = f"""
        SELECT id, name, email
        FROM CUSTOMERS
        {where_sql}
        ORDER BY id ASC
    """
    with conn.cursor() as cur:
        cur.execute(query, params)
        return [CustomerEntity.from_row(row) for row in cur.fetchall()]


def get_customer_by_id(conn: oracledb.Connection, customer_id: int) -> CustomerEntity:
    """Fetch a customer by ID or raise 404."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT id, name, email
            FROM CUSTOMERS
            WHERE id = :customer_id
            """,
            {"customer_id": customer_id},
        )
        row = cur.fetchone()
        if row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Customer with ID {customer_id} was not found.",
            )
        return CustomerEntity.from_row(row)


def create_customer(conn: oracledb.Connection, payload: CustomerCreate) -> CustomerEntity:
    """Insert a new customer, rejecting duplicate email addresses cleanly."""
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id FROM CUSTOMERS WHERE LOWER(email) = LOWER(:email)",
                {"email": payload.email},
            )
            if cur.fetchone() is not None:
                conn.rollback()
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"A customer with email '{payload.email}' already exists.",
                )

            out_id = cur.var(oracledb.NUMBER)
            cur.execute(
                """
                INSERT INTO CUSTOMERS (name, email)
                VALUES (:name, :email)
                RETURNING id INTO :out_id
                """,
                {
                    "name": payload.name,
                    "email": payload.email,
                    "out_id": out_id,
                },
            )
            raw_id = out_id.getvalue()
            new_id = int(raw_id[0] if isinstance(raw_id, list) else raw_id)

        conn.commit()
        return get_customer_by_id(conn, new_id)
    except HTTPException:
        raise
    except oracledb.IntegrityError as exc:
        conn.rollback()
        ora_code = _extract_ora_code(exc)
        if ora_code == 1:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"A customer with email '{payload.email}' already exists.",
            ) from exc
        logger.exception("Integrity error creating customer (ORA-%s).", ora_code)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid customer data.",
        ) from exc
    except oracledb.Error as exc:
        conn.rollback()
        logger.exception("Database error creating customer.")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to create customer due to a database error.",
        ) from exc
