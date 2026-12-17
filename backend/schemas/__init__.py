"""Pydantic request and response schemas for the E-Commerce REST API."""

from .common import ErrorResponse, MessageResponse
from .customer import CustomerCreate, CustomerResponse
from .order import OrderCreate, OrderResponse
from .product import ProductCreate, ProductResponse, ProductUpdate
from .report import CategorySalesItem, LowStockReport, TopProductSalesItem, TotalSalesReport

__all__ = [
    "ErrorResponse",
    "MessageResponse",
    "ProductCreate",
    "ProductUpdate",
    "ProductResponse",
    "CustomerCreate",
    "CustomerResponse",
    "OrderCreate",
    "OrderResponse",
    "CategorySalesItem",
    "TopProductSalesItem",
    "TotalSalesReport",
    "LowStockReport",
]
