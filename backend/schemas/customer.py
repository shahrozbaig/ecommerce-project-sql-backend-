"""Pydantic schemas for Customer management endpoints."""

from __future__ import annotations

import re

from pydantic import BaseModel, ConfigDict, Field, field_validator

EMAIL_REGEX = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")


class CustomerBase(BaseModel):
    name: str = Field(
        ...,
        min_length=1,
        max_length=100,
        description="Customer full name (1-100 characters).",
    )
    email: str = Field(
        ...,
        min_length=5,
        max_length=150,
        description="Unique customer email address (max 150 characters).",
    )

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Customer name cannot be blank.")
        return cleaned

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        cleaned = value.strip().lower()
        if len(cleaned) > 150 or not EMAIL_REGEX.match(cleaned):
            raise ValueError("Invalid email address format.")
        return cleaned


class CustomerCreate(CustomerBase):
    """Request payload for registering a new customer."""

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "name": "Zainab Tariq",
                "email": "zainab.tariq@example.com",
            }
        }
    )


class CustomerResponse(CustomerBase):
    """Response payload representing a customer record in Oracle Database."""

    id: int = Field(..., description="Unique customer primary key.")

    model_config = ConfigDict(
        from_attributes=True,
        json_schema_extra={
            "example": {
                "id": 1,
                "name": "Ali Ahmed",
                "email": "ali@gmail.com",
            }
        },
    )
