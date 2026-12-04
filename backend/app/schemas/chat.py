from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    session_id: str = Field(min_length=1, max_length=128)
    message: str = Field(min_length=1, max_length=12000)


class SourceResponse(BaseModel):
    document_id: str
    filename: str
    chunk_index: int
    score: float


class BookingStatus(BaseModel):
    status: Literal["none", "collecting", "confirmed"]
    missing_fields: list[str]
    booking_id: str | None


class ChatResponse(BaseModel):
    session_id: str
    answer: str
    sources: list[SourceResponse]
    booking: BookingStatus
