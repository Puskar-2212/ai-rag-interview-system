from __future__ import annotations

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class IngestResponse(BaseModel):
    document_id: UUID
    filename: str
    chunking_strategy: Literal["fixed", "sentence"]
    num_chunks: int
    num_characters: int


class DocumentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    filename: str
    content_type: str
    file_size_bytes: int
    chunking_strategy: str
    num_chunks: int
    num_characters: int
    embedding_model: str
    created_at: datetime


class DocumentListResponse(BaseModel):
    items: list[DocumentResponse]
    total: int
    limit: int
    offset: int
