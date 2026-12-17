"""Oracle database operations for Product Management."""

from __future__ import annotations

import logging

import oracledb
from fastapi import HTTPException, status

from models.entities import ProductEntity
from schemas.product import ProductCreate, ProductUpdate

logger = logging.getLogger("ecommerce.services.products")


def _extract_ora_code(exc: oracledb.Error) -> int | None:
    error_obj = exc.args[0] if exc.args else None
    return getattr(error_obj, "code", None)


def list_products(
    conn: oracledb.Connection,
    category: str | None = None,
    search: str | None = None,
) -> list[ProductEntity]:
    """Return all products ordered by ID, with optional category and name filtering."""
    clauses: list[str] = []
    params: dict[str, object] = {}

    if category and category.strip():
        clauses.append("LOWER(category) = LOWER(:category)")
        params["category"] = category.strip()

    if search and search.strip():
        clauses.append("(LOWER(name) LIKE :search OR LOWER(category) LIKE :search)")
        params["search"] = f"%{search.strip().lower()}%"

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    query = f"""
        SELECT id, name, category, price, stock
        FROM PRODUCTS
        {where_sql}
        ORDER BY id ASC
    """

    with conn.cursor() as cur:
        cur.execute(query, params)
        rows = cur.fetchall()
        return [ProductEntity.from_row(row) for row in rows]


def get_product_by_id(conn: oracledb.Connection, product_id: int) -> ProductEntity:
    """Fetch a single product by primary key or raise 404."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT id, name, category, price, stock
            FROM PRODUCTS
            WHERE id = :product_id
            """,
            {"product_id": product_id},
        )
        row = cur.fetchone()
        if row is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Product with ID {product_id} was not found.",
            )
        return ProductEntity.from_row(row)


def create_product(conn: oracledb.Connection, payload: ProductCreate) -> ProductEntity:
    """Insert a new product into PRODUCTS and commit the transaction."""
    try:
        with conn.cursor() as cur:
            out_id = cur.var(oracledb.NUMBER)
            cur.execute(
                """
                INSERT INTO PRODUCTS (name, category, price, stock)
                VALUES (:name, :category, :price, :stock)
                RETURNING id INTO :out_id
                """,
                {
                    "name": payload.name,
                    "category": payload.category,
                    "price": payload.price,
                    "stock": payload.stock,
                    "out_id": out_id,
                },
            )
            raw_id = out_id.getvalue()
            new_id = int(raw_id[0] if isinstance(raw_id, list) else raw_id)
        conn.commit()
        return get_product_by_id(conn, new_id)
    except oracledb.Error as exc:
        conn.rollback()
        ora_code = _extract_ora_code(exc)
        logger.exception("Failed to create product (ORA-%s).", ora_code)
        if ora_code == 2290:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Product price and stock must be non-negative.",
            ) from exc
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to create product due to a database error.",
        ) from exc


def update_product(
    conn: oracledb.Connection,
    product_id: int,
    payload: ProductUpdate,
) -> ProductEntity:
    """Update an existing product inside a transaction with row locking."""
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, name, category, price, stock
                FROM PRODUCTS
                WHERE id = :product_id
                FOR UPDATE
                """,
                {"product_id": product_id},
            )
            existing_row = cur.fetchone()
            if existing_row is None:
                conn.rollback()
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Product with ID {product_id} was not found.",
                )

            existing = ProductEntity.from_row(existing_row)
            updated_name = payload.name if payload.name is not None else existing.name
            updated_category = payload.category if payload.category is not None else existing.category
            updated_price = payload.price if payload.price is not None else existing.price
            updated_stock = payload.stock if payload.stock is not None else existing.stock

            cur.execute(
                """
                UPDATE PRODUCTS
                SET name = :name,
                    category = :category,
                    price = :price,
                    stock = :stock
                WHERE id = :product_id
                """,
                {
                    "name": updated_name,
                    "category": updated_category,
                    "price": updated_price,
                    "stock": updated_stock,
                    "product_id": product_id,
                },
            )
        conn.commit()
        return get_product_by_id(conn, product_id)
    except HTTPException:
        raise
    except oracledb.Error as exc:
        conn.rollback()
        ora_code = _extract_ora_code(exc)
        logger.exception("Failed to update product %s (ORA-%s).", product_id, ora_code)
        if ora_code == 2290:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Product price and stock must be non-negative.",
            ) from exc
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to update product due to a database error.",
        ) from exc


def delete_product(conn: oracledb.Connection, product_id: int) -> int:
    """Delete a product if it exists and is not referenced by existing orders."""
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id FROM PRODUCTS WHERE id = :product_id FOR UPDATE",
                {"product_id": product_id},
            )
            if cur.fetchone() is None:
                conn.rollback()
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"Product with ID {product_id} was not found.",
                )

            cur.execute(
                "DELETE FROM PRODUCTS WHERE id = :product_id",
                {"product_id": product_id},
            )
        conn.commit()
        return product_id
    except HTTPException:
        raise
    except oracledb.IntegrityError as exc:
        conn.rollback()
        ora_code = _extract_ora_code(exc)
        if ora_code == 2292:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"Cannot delete product ID {product_id} because it is referenced by existing orders."
                ),
            ) from exc
        logger.exception("Integrity error deleting product %s.", product_id)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Product cannot be deleted due to existing relational references.",
        ) from exc
    except oracledb.Error as exc:
        conn.rollback()
        logger.exception("Database error deleting product %s.", product_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to delete product due to a database error.",
        ) from exc
