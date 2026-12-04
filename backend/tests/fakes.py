from __future__ import annotations

from typing import Protocol

from app.services.vector_store import SearchHit


class EmbeddingClient(Protocol):
    """Provider-independent text embedding interface."""

    async def embed(self, texts: list[str]) -> list[list[float]]: ...
    async def embed_one(self, text: str) -> list[float]: ...


class FakeEmbeddingClient:
    """Deterministic test embedding provider."""

    async def embed(self, texts: list[str]) -> list[list[float]]:
        return [[float(len(text)), 1.0, 0.0] for text in texts]

    async def embed_one(self, text: str) -> list[float]:
        return (await self.embed([text]))[0]


class FakeVectorStore:
    """In-memory vector store for service tests."""

    def __init__(self) -> None:
        self.points: list[tuple[str, list[float], dict[str, object]]] = []

    async def ensure_collection(self) -> None:
        return None

    async def upsert(self, points: list[tuple[str, list[float], dict[str, object]]]) -> None:
        self.points.extend(points)

    async def search(self, vector: list[float], top_k: int, min_score: float) -> list[SearchHit]:
        del vector, min_score
        return [
            SearchHit(
                str(payload["document_id"]),
                str(payload["filename"]),
                int(payload["chunk_index"]),
                str(payload["text"]),
                0.9,
            )
            for _, _, payload in self.points[:top_k]
        ]

    async def delete_by_document(self, document_id: str) -> None:
        self.points = [point for point in self.points if point[2].get("document_id") != document_id]

    async def ping(self) -> bool:
        return True
