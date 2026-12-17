"""Pydantic schemas for Order placement and retrieval endpoints."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


class OrderCreate(BaseModel):
    """Request payload for placing a customer order."""

    customer_id: int = Field(
        ...,
        gt=0,
        description="ID of an existing customer placing the order.",
    )
    product_id: int = Field(
        ...,
        gt=0,
        description="ID of an existing product being ordered.",
    )
    quantity: int = Field(
        ...,
        gt=0,
        le=1_000_000,
        description="Number of units to purchase (must be strictly greater than 0).",
    )

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "customer_id": 1,
                "product_id": 2,
                "quantity": 2,
            }
        }
    )


class OrderResponse(BaseModel):
    """Response payload representing a persisted order with customer and product details."""

    id: int = Field(..., description="Unique order primary key.")
    customer_id: int = Field(..., description="Foreign key referencing Customers.id.")
    product_id: int = Field(..., description="Foreign key referencing Products.id.")
    quantity: int = Field(..., description="Ordered unit quantity.")
    total_price: float = Field(..., description="Calculated total order price (unit price * quantity).")
    customer_name: str | None = Field(default=None, description="Customer full name.")
    customer_email: str | None = Field(default=None, description="Customer email address.")
    product_name: str | None = Field(default=None, description="Ordered product name.")
    product_category: str | None = Field(default=None, description="Ordered product category.")
    unit_price: float | None = Field(default=None, description="Current unit price of the product.")

    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "example": {
                "id": 1,
                "customer_id": 1,
                "product_id": 2,
                "quantity": 2,
                "total_price": 3000.0,
                "customer_name": "Ali Ahmed",
                "customer_email": "ali@gmail.com",
                "product_name": "Mouse",
                "product_category": "Accessories",
                "unit_price": 1500.0,
            }
        },
    )
