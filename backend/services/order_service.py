"""Transactional order processing with row-level locking on Oracle Database."""

from __future__ import annotations

import logging
from decimal import Decimal, ROUND_HALF_UP

import oracledb
from fastapi import HTTPException, status

from models.entities import OrderEntity
from schemas.order import OrderCreate

logger = logging.getLogger("ecommerce.services.orders")

MAX_ORDER_TOTAL = Decimal("99999999.99")

ORDER_SELECT_JOIN = """
    SELECT
        o.id,
        o.customer_id,
        o.product_id,
        o.quantity,
        o.total_price,
        c.name AS customer_name,
        c.email AS customer_email,
        p.name AS product_name,
        p.category AS product_category,
        p.price AS unit_price
    FROM ORDERS o
    JOIN CUSTOMERS c ON c.id = o.customer_id
    JOIN PRODUCTS p ON p.id = o.product_id
"""


def list_orders(conn: oracledb.Connection) -> list[OrderEntity]:
    """Return all orders enriched with customer and product metadata, newest first."""
    with conn.cursor() as cur:
        cur.execute(f"{ORDER_SELECT_JOIN} ORDER BY o.id DESC")
        return [OrderEntity.from_joined_row(row) for row in cur.fetchall()]


def get_order_by_id(conn: oracledb.Connection, order_id: int) -> OrderEntity:
    """Return a single order by primary key or raise 404."""
    with conn.cursor() as cur:
        cur.execute(
            f"{ORDER_SELECT_JOIN} WHERE o.id = :order_id",
            {"order_id": order_id},
        )
        row = cur.fetchone()
        if row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Order with ID {order_id} was not found.",
            )
        return OrderEntity.from_joined_row(row)


def place_order(conn: oracledb.Connection, payload: OrderCreate) -> OrderEntity:
    """
    Execute atomic order placement inside an Oracle transaction:
    1. Verify customer exists.
    2. Lock product row with SELECT ... FOR UPDATE and verify product exists.
    3. Verify sufficient stock (never allow negative stock).
    4. Calculate total_price = price * quantity.
    5. Deduct product stock.
    6. Insert order record into ORDERS.
    7. Commit transaction (or rollback on any error).
    """
    try:
        with conn.cursor() as cur:
            # Step 1: Verify customer exists
            cur.execute(
                "SELECT id, name, email FROM CUSTOMERS WHERE id = :customer_id",
                {"customer_id": payload.customer_id},
            )
            customer_row = cur.fetchone()
            if customer_row is None:
                conn.rollback()
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Customer with ID {payload.customer_id} does not exist.",
                )

            # Step 2: Lock selected product row to prevent concurrent overselling
            cur.execute(
                """
                SELECT id, name, category, price, stock
                FROM PRODUCTS
                WHERE id = :product_id
                FOR UPDATE
                """,
                {"product_id": payload.product_id},
            )
            product_row = cur.fetchone()
            if product_row is None:
                conn.rollback()
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Product with ID {payload.product_id} does not exist.",
                )

            product_name = str(product_row[1])
            unit_price = Decimal(str(product_row[3]))
            available_stock = int(product_row[4])

            # Step 3: Validate sufficient inventory
            if available_stock < payload.quantity:
                conn.rollback()
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=(
                        f"Insufficient stock for product '{product_name}' (ID {payload.product_id}). "
                        f"Available: {available_stock}, requested: {payload.quantity}."
                    ),
                )

            # Step 4: Calculate total_price = price * quantity
            total_price = (unit_price * Decimal(payload.quantity)).quantize(
                Decimal("0.01"), rounding=ROUND_HALF_UP
            )
            if total_price > MAX_ORDER_TOTAL:
                conn.rollback()
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Calculated order total exceeds maximum supported precision.",
                )

            # Step 5: Reduce product stock safely
            cur.execute(
                """
                UPDATE PRODUCTS
                SET stock = stock - :quantity
                WHERE id = :product_id AND stock >= :quantity
                """,
                {
                    "quantity": payload.quantity,
                    "product_id": payload.product_id,
                },
            )
            if cur.rowcount != 1:
                conn.rollback()
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Product stock changed concurrently; insufficient inventory available.",
                )

            # Step 6: Insert new order into ORDERS
            out_id = cur.var(oracledb.NUMBER)
            cur.execute(
                """
                INSERT INTO ORDERS (customer_id, product_id, quantity, total_price)
                VALUES (:customer_id, :product_id, :quantity, :total_price)
                RETURNING id INTO :out_id
                """,
                {
                    "customer_id": payload.customer_id,
                    "product_id": payload.product_id,
                    "quantity": payload.quantity,
                    "total_price": float(total_price),
                    "out_id": out_id,
                },
            )
            raw_id = out_id.getvalue()
            new_order_id = int(raw_id[0] if isinstance(raw_id, list) else raw_id)

        # Step 7: Commit atomic transaction
        conn.commit()
        return get_order_by_id(conn, new_order_id)
    except HTTPException:
        raise
    except oracledb.Error as exc:
        conn.rollback()
        logger.exception(
            "Database error while placing order (customer_id=%s, product_id=%s, quantity=%s).",
            payload.customer_id,
            payload.product_id,
            payload.quantity,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Order could not be processed due to a database transaction error.",
        ) from exc
