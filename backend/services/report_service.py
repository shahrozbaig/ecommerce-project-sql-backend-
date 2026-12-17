"""Reporting queries for total sales analytics and low-stock alerts."""

from __future__ import annotations

import oracledb

from models.entities import ProductEntity
from schemas.product import ProductResponse
from schemas.report import (
    CategorySalesItem,
    LowStockReport,
    TopProductSalesItem,
    TotalSalesReport,
)


def get_total_sales_report(conn: oracledb.Connection) -> TotalSalesReport:
    """Compute real-time sales totals, category revenue, and top-selling products."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT
                NVL(SUM(total_price), 0) AS total_sales,
                COUNT(*) AS total_orders,
                NVL(SUM(quantity), 0) AS total_items_sold,
                NVL(AVG(total_price), 0) AS avg_order_value
            FROM ORDERS
            """
        )
        summary = cur.fetchone()
        total_sales = round(float(summary[0]), 2) if summary else 0.0
        total_orders = int(summary[1]) if summary else 0
        total_items_sold = int(summary[2]) if summary else 0
        average_order_value = round(float(summary[3]), 2) if summary else 0.0

        cur.execute(
            """
            SELECT
                p.category,
                COUNT(o.id) AS orders_count,
                NVL(SUM(o.quantity), 0) AS units_sold,
                NVL(SUM(o.total_price), 0) AS revenue
            FROM PRODUCTS p
            LEFT JOIN ORDERS o ON o.product_id = p.id
            GROUP BY p.category
            ORDER BY revenue DESC, p.category ASC
            """
        )
        category_items = [
            CategorySalesItem(
                category=str(row[0]),
                orders_count=int(row[1]),
                units_sold=int(row[2]),
                revenue=round(float(row[3]), 2),
            )
            for row in cur.fetchall()
        ]

        cur.execute(
            """
            SELECT
                p.id,
                p.name,
                p.category,
                NVL(SUM(o.quantity), 0) AS units_sold,
                NVL(SUM(o.total_price), 0) AS revenue
            FROM PRODUCTS p
            JOIN ORDERS o ON o.product_id = p.id
            GROUP BY p.id, p.name, p.category
            ORDER BY revenue DESC, units_sold DESC
            FETCH FIRST 10 ROWS ONLY
            """
        )
        top_products = [
            TopProductSalesItem(
                product_id=int(row[0]),
                product_name=str(row[1]),
                category=str(row[2]),
                units_sold=int(row[3]),
                revenue=round(float(row[4]), 2),
            )
            for row in cur.fetchall()
        ]

    return TotalSalesReport(
        total_sales=total_sales,
        total_orders=total_orders,
        total_items_sold=total_items_sold,
        average_order_value=average_order_value,
        sales_by_category=category_items,
        top_products=top_products,
    )


def get_low_stock_report(conn: oracledb.Connection, threshold: int = 5) -> LowStockReport:
    """Return all products with stock strictly below `threshold` (defaults to 5)."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT id, name, category, price, stock
            FROM PRODUCTS
            WHERE stock < :threshold
            ORDER BY stock ASC, id ASC
            """,
            {"threshold": threshold},
        )
        entities = [ProductEntity.from_row(row) for row in cur.fetchall()]

    products = [
        ProductResponse(
            id=item.id,
            name=item.name,
            category=item.category,
            price=item.price,
            stock=item.stock,
        )
        for item in entities
    ]
    out_of_stock = sum(1 for item in products if item.stock == 0)
    return LowStockReport(
        threshold=threshold,
        count=len(products),
        out_of_stock_count=out_of_stock,
        products=products,
    )
