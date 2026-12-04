from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class SearchHit:
    """A vector search result with source metadata."""

    document_id: str
    filename: str
    chunk_index: int
    text: str
    score: float


class EmbeddingClient(Protocol):
    """Provider-independent text embedding interface."""

    async def embed(self, texts: list[str]) -> list[list[float]]: ...
    async def embed_one(self, text: str) -> list[float]: ...


class OpenAIEmbeddingClient:
    """OpenAI embedding adapter with bounded batching and retries."""

    def __init__(self, api_key: str, model: str, batch_size: int = 64) -> None:
        from openai import AsyncOpenAI

        self._client = AsyncOpenAI(api_key=api_key, max_retries=3, timeout=45.0)
        self._model = model
        self._batch_size = batch_size

    async def embed(self, texts: list[str]) -> list[list[float]]:
        vectors: list[list[float]] = []
        for start in range(0, len(texts), self._batch_size):
            response = await self._client.embeddings.create(
                model=self._model, input=texts[start : start + self._batch_size]
            )
            vectors.extend(
                [item.embedding for item in sorted(response.data, key=lambda item: item.index)]
            )
        return vectors

    async def embed_one(self, text: str) -> list[float]:
        result = await self.embed([text])
        return result[0]


class VectorStore(Protocol):
    """Provider-independent vector storage interface."""

    async def ensure_collection(self) -> None: ...
    async def upsert(self, points: list[tuple[str, list[float], dict[str, object]]]) -> None: ...
    async def search(
        self, vector: list[float], top_k: int, min_score: float
    ) -> list[SearchHit]: ...
    async def delete_by_document(self, document_id: str) -> None: ...
    async def ping(self) -> bool: ...


class QdrantVectorStore:
    """Qdrant async adapter."""

    def __init__(self, url: str, api_key: str | None, collection: str, dimensions: int) -> None:
        from qdrant_client import AsyncQdrantClient

        self._client = AsyncQdrantClient(url=url, api_key=api_key or None)
        self._collection = collection
        self._dimensions = dimensions

    async def ensure_collection(self) -> None:
        from qdrant_client.http import models

        collections = await self._client.get_collections()
        if self._collection not in {item.name for item in collections.collections}:
            await self._client.create_collection(
                self._collection,
                vectors_config=models.VectorParams(
                    size=self._dimensions, distance=models.Distance.COSINE
                ),
            )
        await self._client.create_payload_index(
            self._collection, "document_id", field_schema=models.PayloadSchemaType.KEYWORD
        )

    async def upsert(self, points: list[tuple[str, list[float], dict[str, object]]]) -> None:
        from qdrant_client.http import models

        await self._client.upsert(
            self._collection,
            [
                models.PointStruct(id=point_id, vector=vector, payload=payload)
                for point_id, vector, payload in points
            ],
        )

    async def search(self, vector: list[float], top_k: int, min_score: float) -> list[SearchHit]:
        hits = await self._client.query_points(
            self._collection,
            query=vector,
            limit=top_k,
            score_threshold=min_score,
            with_payload=True,
        )
        result: list[SearchHit] = []
        for point in hits.points:
            payload = point.payload or {}
            result.append(
                SearchHit(
                    str(payload["document_id"]),
                    str(payload["filename"]),
                    int(payload["chunk_index"]),
                    str(payload["text"]),
                    float(point.score),
                )
            )
        return result

    async def delete_by_document(self, document_id: str) -> None:
        from qdrant_client.http import models

        await self._client.delete(
            self._collection,
            points_selector=models.FilterSelector(
                filter=models.Filter(
                    must=[
                        models.FieldCondition(
                            key="document_id", match=models.MatchValue(value=document_id)
                        )
                    ]
                )
            ),
        )

    async def ping(self) -> bool:
        await self._client.get_collections()
        return True

    async def close(self) -> None:
        await self._client.close()


def point_id(document_id: str, index: int) -> str:
    """Return a stable point id for a document chunk."""
    return str(uuid.uuid5(uuid.NAMESPACE_URL, f"{document_id}:{index}"))
