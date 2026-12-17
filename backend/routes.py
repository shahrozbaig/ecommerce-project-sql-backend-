"""Consolidated REST API routes for Products, Customers, Orders, Reports, and System health."""

from __future__ import annotations

import oracledb
from fastapi import APIRouter, Depends, Path, Query, status

from database import check_database_health, get_db
from schemas.common import ErrorResponse, MessageResponse
from schemas.customer import CustomerCreate, CustomerResponse
from schemas.order import OrderCreate, OrderResponse
from schemas.product import ProductCreate, ProductResponse, ProductUpdate
from schemas.report import LowStockReport, TotalSalesReport
from services import customer_service, order_service, product_service, report_service

router = APIRouter()


# ---------------------------------------------------------------------------
# System Health Route
# ---------------------------------------------------------------------------


@router.get(
    "/health",
    tags=["System"],
    summary="Health check",
    description="Verifies API availability and live Oracle AI Database connectivity.",
)
def health_check() -> dict[str, str]:
    db_health = check_database_health()
    return {"status": "healthy", **db_health}


# ---------------------------------------------------------------------------
# Product Management Routes
# ---------------------------------------------------------------------------


@router.post(
    "/products",
    tags=["Products"],
    response_model=ProductResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add a new product",
    description="Creates a new product record in the Oracle `PRODUCTS` table with validated price and stock.",
    responses={
        201: {"description": "Product created successfully."},
        400: {"model": ErrorResponse, "description": "Invalid product attributes."},
        422: {"description": "Request validation failed."},
        500: {"model": ErrorResponse, "description": "Database error."},
    },
)
def add_product(
    payload: ProductCreate,
    conn: oracledb.Connection = Depends(get_db),
) -> ProductResponse:
    entity = product_service.create_product(conn, payload)
    return ProductResponse.model_validate(entity)


@router.get(
    "/products",
    tags=["Products"],
    response_model=list[ProductResponse],
    status_code=status.HTTP_200_OK,
    summary="Get all products",
    description="Retrieves all products from the Oracle `PRODUCTS` table, optionally filtered by category or search term.",
    responses={
        200: {"description": "List of products retrieved successfully."},
        500: {"model": ErrorResponse, "description": "Database error."},
    },
)
def get_all_products(
    category: str | None = Query(default=None, description="Optional exact category filter."),
    search: str | None = Query(default=None, description="Optional search keyword matching name or category."),
    conn: oracledb.Connection = Depends(get_db),
) -> list[ProductResponse]:
    entities = product_service.list_products(conn, category=category, search=search)
    return [ProductResponse.model_validate(item) for item in entities]


@router.get(
    "/products/{id}",
    tags=["Products"],
    response_model=ProductResponse,
    status_code=status.HTTP_200_OK,
    summary="Get product by ID",
    description="Retrieves a single product record by its primary key ID.",
    responses={
        200: {"description": "Product found."},
        404: {"model": ErrorResponse, "description": "Product not found."},
    },
)
def get_product(
    id: int = Path(..., gt=0, description="Unique product ID."),
    conn: oracledb.Connection = Depends(get_db),
) -> ProductResponse:
    entity = product_service.get_product_by_id(conn, id)
    return ProductResponse.model_validate(entity)


@router.put(
    "/products/{id}",
    tags=["Products"],
    response_model=ProductResponse,
    status_code=status.HTTP_200_OK,
    summary="Update product",
    description="Updates name, category, price, and/or stock for an existing product using row locking.",
    responses={
        200: {"description": "Product updated successfully."},
        400: {"model": ErrorResponse, "description": "Invalid update values."},
        404: {"model": ErrorResponse, "description": "Product not found."},
        422: {"description": "Request validation failed."},
    },
)
def update_product(
    payload: ProductUpdate,
    id: int = Path(..., gt=0, description="Unique product ID."),
    conn: oracledb.Connection = Depends(get_db),
) -> ProductResponse:
    entity = product_service.update_product(conn, id, payload)
    return ProductResponse.model_validate(entity)


@router.delete(
    "/products/{id}",
    tags=["Products"],
    response_model=MessageResponse,
    status_code=status.HTTP_200_OK,
    summary="Delete product",
    description=(
        "Deletes an existing product from the Oracle `PRODUCTS` table. "
        "Returns HTTP 409 Conflict if the product is referenced by existing orders."
    ),
    responses={
        200: {"description": "Product deleted successfully."},
        404: {"model": ErrorResponse, "description": "Product not found."},
        409: {"model": ErrorResponse, "description": "Product has associated orders and cannot be deleted."},
    },
)
def delete_product(
    id: int = Path(..., gt=0, description="Unique product ID."),
    conn: oracledb.Connection = Depends(get_db),
) -> MessageResponse:
    deleted_id = product_service.delete_product(conn, id)
    return MessageResponse(message=f"Product ID {deleted_id} deleted successfully.", id=deleted_id)


# ---------------------------------------------------------------------------
# Customer Management Routes
# ---------------------------------------------------------------------------


@router.post(
    "/customers",
    tags=["Customers"],
    response_model=CustomerResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add a new customer",
    description="Creates a new customer in the Oracle `CUSTOMERS` table and enforces unique email addresses.",
    responses={
        201: {"description": "Customer created successfully."},
        409: {"model": ErrorResponse, "description": "Customer email already exists."},
        422: {"description": "Request validation failed."},
        500: {"model": ErrorResponse, "description": "Database error."},
    },
)
def add_customer(
    payload: CustomerCreate,
    conn: oracledb.Connection = Depends(get_db),
) -> CustomerResponse:
    entity = customer_service.create_customer(conn, payload)
    return CustomerResponse.model_validate(entity)


@router.get(
    "/customers",
    tags=["Customers"],
    response_model=list[CustomerResponse],
    status_code=status.HTTP_200_OK,
    summary="Get all customers",
    description="Retrieves all registered customers from the Oracle `CUSTOMERS` table.",
    responses={
        200: {"description": "List of customers retrieved successfully."},
        500: {"model": ErrorResponse, "description": "Database error."},
    },
)
def get_all_customers(
    search: str | None = Query(default=None, description="Optional search keyword matching name or email."),
    conn: oracledb.Connection = Depends(get_db),
) -> list[CustomerResponse]:
    entities = customer_service.list_customers(conn, search=search)
    return [CustomerResponse.model_validate(item) for item in entities]


@router.get(
    "/customers/{id}",
    tags=["Customers"],
    response_model=CustomerResponse,
    status_code=status.HTTP_200_OK,
    summary="Get customer by ID",
    description="Retrieves a single customer record by primary key ID.",
    responses={
        200: {"description": "Customer found."},
        404: {"model": ErrorResponse, "description": "Customer not found."},
    },
)
def get_customer(
    id: int = Path(..., gt=0, description="Unique customer ID."),
    conn: oracledb.Connection = Depends(get_db),
) -> CustomerResponse:
    entity = customer_service.get_customer_by_id(conn, id)
    return CustomerResponse.model_validate(entity)


# ---------------------------------------------------------------------------
# Order Management Routes
# ---------------------------------------------------------------------------


@router.post(
    "/orders",
    tags=["Orders"],
    response_model=OrderResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Place an order",
    description=(
        "Places an order inside an atomic Oracle database transaction: verifies the customer and product, "
        "locks the product row (`SELECT ... FOR UPDATE`), validates sufficient stock, computes `total_price`, "
        "deducts inventory, inserts the order, and commits."
    ),
    responses={
        201: {"description": "Order placed and product stock updated."},
        400: {"model": ErrorResponse, "description": "Insufficient stock or invalid order total."},
        404: {"model": ErrorResponse, "description": "Customer or product does not exist."},
        409: {"model": ErrorResponse, "description": "Concurrent inventory conflict."},
        422: {"description": "Request validation failed."},
        500: {"model": ErrorResponse, "description": "Database transaction error."},
    },
)
def create_order(
    payload: OrderCreate,
    conn: oracledb.Connection = Depends(get_db),
) -> OrderResponse:
    entity = order_service.place_order(conn, payload)
    return OrderResponse.model_validate(entity)


@router.get(
    "/orders",
    tags=["Orders"],
    response_model=list[OrderResponse],
    status_code=status.HTTP_200_OK,
    summary="Get all orders",
    description="Retrieves all orders with joined customer and product details.",
    responses={
        200: {"description": "Orders retrieved successfully."},
        500: {"model": ErrorResponse, "description": "Database error."},
    },
)
def get_all_orders(
    conn: oracledb.Connection = Depends(get_db),
) -> list[OrderResponse]:
    entities = order_service.list_orders(conn)
    return [OrderResponse.model_validate(item) for item in entities]


@router.get(
    "/orders/{id}",
    tags=["Orders"],
    response_model=OrderResponse,
    status_code=status.HTTP_200_OK,
    summary="Get order by ID",
    description="Retrieves a single order record by primary key ID, including customer and product details.",
    responses={
        200: {"description": "Order found."},
        404: {"model": ErrorResponse, "description": "Order not found."},
    },
)
def get_order(
    id: int = Path(..., gt=0, description="Unique order ID."),
    conn: oracledb.Connection = Depends(get_db),
) -> OrderResponse:
    entity = order_service.get_order_by_id(conn, id)
    return OrderResponse.model_validate(entity)


# ---------------------------------------------------------------------------
# Sales & Low-Stock Report Routes
# ---------------------------------------------------------------------------


@router.get(
    "/reports/total-sales",
    tags=["Reports"],
    response_model=TotalSalesReport,
    status_code=status.HTTP_200_OK,
    summary="Calculate total sales",
    description=(
        "Computes total sales revenue, total orders, total items sold, average order value, "
        "category breakdown, and top-performing products directly from Oracle Database."
    ),
    responses={
        200: {"description": "Total sales report computed successfully."},
        500: {"model": ErrorResponse, "description": "Database error."},
    },
)
def get_total_sales(
    conn: oracledb.Connection = Depends(get_db),
) -> TotalSalesReport:
    return report_service.get_total_sales_report(conn)


@router.get(
    "/reports/low-stock",
    tags=["Reports"],
    response_model=LowStockReport,
    status_code=status.HTTP_200_OK,
    summary="Show products with stock below 5",
    description="Lists all products whose available stock is strictly below the threshold (defaults to 5).",
    responses={
        200: {"description": "Low-stock inventory report retrieved successfully."},
        500: {"model": ErrorResponse, "description": "Database error."},
    },
)
def get_low_stock_products(
    threshold: int = Query(
        default=5,
        ge=1,
        le=1000,
        description="Stock threshold; returns products with stock strictly less than this number (default: 5).",
    ),
    conn: oracledb.Connection = Depends(get_db),
) -> LowStockReport:
    return report_service.get_low_stock_report(conn, threshold=threshold)
