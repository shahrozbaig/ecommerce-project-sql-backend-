"""Pydantic schemas for Product CRUD endpoints."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class ProductBase(BaseModel):
    name: str = Field(
        ...,
        min_length=1,
        max_length=100,
        description="Product display name (1-100 characters).",
    )
    category: str = Field(
        ...,
        min_length=1,
        max_length=100,
        description="Product category name (1-100 characters).",
    )
    price: float = Field(
        ...,
        ge=0,
        le=99_999_999.99,
        description="Unit price (non-negative, up to NUMBER(10,2) precision).",
    )
    stock: int = Field(
        ...,
        ge=0,
        le=1_000_000_000,
        description="Available inventory units (non-negative integer).",
    )

    @field_validator("name", "category")
    @classmethod
    def strip_and_require_non_empty(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank or whitespace only.")
        return cleaned

    @field_validator("price")
    @classmethod
    def round_price(cls, value: float) -> float:
        return round(float(value), 2)


class ProductCreate(ProductBase):
    """Request payload for creating a new product."""

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "name": "Wireless Mechanical Keyboard",
                "category": "Accessories",
                "price": 4500.00,
                "stock": 25,
            }
        }
    )


class ProductUpdate(BaseModel):
    """Request payload for updating an existing product."""

    name: str | None = Field(
        default=None,
        min_length=1,
        max_length=100,
        description="Updated product name (1-100 characters).",
    )
    category: str | None = Field(
        default=None,
        min_length=1,
        max_length=100,
        description="Updated product category (1-100 characters).",
    )
    price: float | None = Field(
        default=None,
        ge=0,
        le=99_999_999.99,
        description="Updated unit price (non-negative).",
    )
    stock: int | None = Field(
        default=None,
        ge=0,
        le=1_000_000_000,
        description="Updated available stock (non-negative integer).",
    )

    @field_validator("name", "category")
    @classmethod
    def validate_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank or whitespace only.")
        return cleaned

    @field_validator("price")
    @classmethod
    def round_optional_price(cls, value: float | None) -> float | None:
        return round(float(value), 2) if value is not None else None

    @model_validator(mode="after")
    def require_at_least_one_field(self) -> ProductUpdate:
        if (
            self.name is None
            and self.category is None
            and self.price is None
            and self.stock is None
        ):
            raise ValueError("At least one field (name, category, price, or stock) must be provided.")
        return self

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "name": "Wireless Mechanical Keyboard Pro",
                "category": "Accessories",
                "price": 4800.00,
                "stock": 30,
            }
        }
    )


class ProductResponse(ProductBase):
    """Response payload representing a product record in Oracle Database."""

    id: int = Field(..., description="Unique product primary key.")

    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "example": {
                "id": 1,
                "name": "Laptop",
                "category": "Electronics",
                "price": 100000.0,
                "stock": 10,
            }
        },
    )
