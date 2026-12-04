from __future__ import annotations

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_settings_dependency, get_vector_store
from app.core.config import Settings
from app.db.session import get_session
from app.repositories.document_repo import DocumentRepository
from app.schemas.ingestion import DocumentListResponse, IngestResponse
from app.services.chunking import ChunkingStrategy
from app.services.embeddings import OpenAIEmbeddingClient
from app.services.extraction import DocumentTextExtractor
from app.services.ingestion_service import IngestionService
from app.services.vector_store import VectorStore

router = APIRouter()


@router.post("/ingest", response_model=IngestResponse, status_code=201)
async def ingest_file(
    file: UploadFile = File(...),
    chunking_strategy: ChunkingStrategy = Form(ChunkingStrategy.FIXED),
    session: AsyncSession = Depends(get_session),
    settings: Settings = Depends(get_settings_dependency),
    vectors: VectorStore = Depends(get_vector_store),
) -> IngestResponse:
    """Extract and index a PDF or text document."""
    content = await file.read(settings.max_upload_mb * 1024 * 1024 + 1)
    service = IngestionService(
        settings,
        DocumentTextExtractor(),
        OpenAIEmbeddingClient(settings.openai_api_key, settings.embedding_model),
        vectors,
    )
    document = await service.ingest(
        session,
        file.filename or "upload",
        file.content_type or "application/octet-stream",
        content,
        chunking_strategy,
    )
    return IngestResponse(
        document_id=document.id,
        filename=document.filename,
        chunking_strategy=document.chunking_strategy,
        num_chunks=document.num_chunks,
        num_characters=document.num_characters,
    )


@router.get("/documents", response_model=DocumentListResponse)
async def list_documents(
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    session: AsyncSession = Depends(get_session),
) -> DocumentListResponse:
    """List ingested document metadata."""
    items, total = await DocumentRepository(session).list(limit, offset)
    return DocumentListResponse(items=items, total=total, limit=limit, offset=offset)
