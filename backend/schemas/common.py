"""Shared API response schemas."""

from pydantic import BaseModel, ConfigDict, Field


class ErrorResponse(BaseModel):
    """Standardized error payload returned on HTTP 4xx/5xx responses."""

    detail: str = Field(..., description="Human-readable error explanation.")

    model_config = ConfigDict(
        json_schema_extra={"example": {"detail": "Requested resource was not found."}}
    )


class MessageResponse(BaseModel):
    """Standardized confirmation payload for delete or action endpoints."""

    message: str = Field(..., description="Confirmation message.")
    id: int | None = Field(default=None, description="Identifier of the affected record.")

    model_config = ConfigDict(
        json_schema_extra={"example": {"message": "Product deleted successfully.", "id": 6}}
    )
