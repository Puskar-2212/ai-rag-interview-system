from __future__ import annotations

from collections.abc import AsyncIterator
from uuid import UUID

import pytest
from fakes import FakeEmbeddingClient, FakeVectorStore
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import Settings
from app.core.exceptions import EmptyDocumentError, PayloadTooLargeError, UnsupportedFileTypeError
from app.models import Base
from app.services.chunking import ChunkingStrategy
from app.services.ingestion_service import IngestionService


class TextExtractor:
    async def extract(self, filename: str, content: bytes) -> str:
        del filename
        return content.decode("utf-8")


@pytest.fixture
async def db_session() -> AsyncIterator[AsyncSession]:
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    factory = async_sessionmaker(engine, expire_on_commit=False)
    async with factory() as session:
        yield session
    await engine.dispose()


@pytest.mark.asyncio
async def test_ingestion_indexes_text_and_persists_metadata(db_session: AsyncSession) -> None:
    settings = Settings(openai_api_key="test", max_upload_mb=1)
    vectors = FakeVectorStore()
    service = IngestionService(settings, TextExtractor(), FakeEmbeddingClient(), vectors)
    document = await service.ingest(
        db_session,
        "folder\\guide.txt",
        "text/plain",
        b"One sentence. Two sentence.",
        ChunkingStrategy.SENTENCE,
    )
    assert document.filename == "guide.txt"
    assert document.num_chunks == 1
    assert len(vectors.points) == 1
    assert UUID(str(vectors.points[0][2]["document_id"])) == document.id


@pytest.mark.asyncio
async def test_ingestion_rejects_unsupported_large_and_empty_files(
    db_session: AsyncSession,
) -> None:
    settings = Settings(openai_api_key="test", max_upload_mb=1)
    service = IngestionService(settings, TextExtractor(), FakeEmbeddingClient(), FakeVectorStore())
    with pytest.raises(UnsupportedFileTypeError):
        await service.ingest(db_session, "bad.doc", "text/plain", b"abc", ChunkingStrategy.FIXED)
    with pytest.raises(PayloadTooLargeError):
        await service.ingest(
            db_session, "large.txt", "text/plain", b"x" * (1024 * 1024 + 1), ChunkingStrategy.FIXED
        )
    with pytest.raises(EmptyDocumentError):
        await service.ingest(db_session, "empty.txt", "text/plain", b"  ", ChunkingStrategy.FIXED)
