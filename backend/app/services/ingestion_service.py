from __future__ import annotations

import uuid
from pathlib import Path

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings
from app.core.exceptions import EmptyDocumentError, PayloadTooLargeError, UnsupportedFileTypeError
from app.models.document import Document
from app.repositories.document_repo import DocumentRepository
from app.services.chunking import ChunkingStrategy, get_chunker
from app.services.embeddings import EmbeddingClient
from app.services.extraction import TextExtractor
from app.services.vector_store import VectorStore, point_id


class IngestionService:
    """Coordinate extraction, chunking, vector indexing, and SQL metadata."""

    def __init__(
        self,
        settings: Settings,
        extractor: TextExtractor,
        embeddings: EmbeddingClient,
        vectors: VectorStore,
    ) -> None:
        self._settings = settings
        self._extractor = extractor
        self._embeddings = embeddings
        self._vectors = vectors

    async def ingest(
        self,
        session: AsyncSession,
        filename: str,
        content_type: str,
        content: bytes,
        strategy: ChunkingStrategy,
    ) -> Document:
        suffix = Path(filename).suffix.lower()
        if suffix not in {".pdf", ".txt"}:
            raise UnsupportedFileTypeError("Only PDF and TXT files are supported.")
        if len(content) > self._settings.max_upload_mb * 1024 * 1024:
            raise PayloadTooLargeError(
                f"File exceeds the {self._settings.max_upload_mb} MB upload limit."
            )
        safe_name = filename.replace("\\", "/").split("/")[-1][:255]
        text = await self._extractor.extract(safe_name, content)
        if not text.strip():
            raise EmptyDocumentError("No text could be extracted from this file.")
        chunks = get_chunker(strategy).chunk(text)
        if not chunks:
            raise EmptyDocumentError("No text could be extracted from this file.")
        vectors = await self._embeddings.embed(chunks)
        document_id = str(uuid.uuid4())
        points = [
            (
                point_id(document_id, i),
                vectors[i],
                {
                    "document_id": document_id,
                    "chunk_index": i,
                    "text": chunk,
                    "filename": safe_name,
                    "chunking_strategy": strategy.value,
                },
            )
            for i, chunk in enumerate(chunks)
        ]
        await self._vectors.upsert(points)
        document = Document(
            id=uuid.UUID(document_id),
            filename=safe_name,
            content_type=content_type,
            file_size_bytes=len(content),
            chunking_strategy=strategy.value,
            num_chunks=len(chunks),
            num_characters=len(text),
            embedding_model=self._settings.embedding_model,
        )
        try:
            self._session_repo = DocumentRepository(session)
            return await self._session_repo.add(document)
        except Exception:
            try:
                await self._vectors.delete_by_document(document_id)
            except Exception:
                pass
            raise
