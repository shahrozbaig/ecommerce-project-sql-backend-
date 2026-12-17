"""Dataclass representations of the Oracle PRODUCTS, CUSTOMERS, and ORDERS tables."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Sequence


@dataclass(slots=True)
class ProductEntity:
    """Represents a row in ECOMMERCE_USER.PRODUCTS."""

    id: int
    name: str
    category: str
    price: float
    stock: int

    @classmethod
    def from_row(cls, row: Sequence[Any]) -> ProductEntity:
        return cls(
            id=int(row[0]),
            name=str(row[1]),
            category=str(row[2]),
            price=round(float(row[3]), 2),
            stock=int(row[4]),
        )


@dataclass(slots=True)
class CustomerEntity:
    """Represents a row in ECOMMERCE_USER.CUSTOMERS."""

    id: int
    name: str
    email: str

    @classmethod
    def from_row(cls, row: Sequence[Any]) -> CustomerEntity:
        return cls(
            id=int(row[0]),
            name=str(row[1]),
            email=str(row[2]),
        )


@dataclass(slots=True)
class OrderEntity:
    """Represents a row in ECOMMERCE_USER.ORDERS with optional joined metadata."""

    id: int
    customer_id: int
    product_id: int
    quantity: int
    total_price: float
    customer_name: str | None = None
    customer_email: str | None = None
    product_name: str | None = None
    product_category: str | None = None
    unit_price: float | None = None

    @classmethod
    def from_joined_row(cls, row: Sequence[Any]) -> OrderEntity:
        return cls(
            id=int(row[0]),
            customer_id=int(row[1]),
            product_id=int(row[2]),
            quantity=int(row[3]),
            total_price=round(float(row[4]), 2),
            customer_name=str(row[5]) if len(row) > 5 and row[5] is not None else None,
            customer_email=str(row[6]) if len(row) > 6 and row[6] is not None else None,
            product_name=str(row[7]) if len(row) > 7 and row[7] is not None else None,
            product_category=str(row[8]) if len(row) > 8 and row[8] is not None else None,
            unit_price=round(float(row[9]), 2) if len(row) > 9 and row[9] is not None else None,
        )
