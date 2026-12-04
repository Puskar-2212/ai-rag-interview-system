from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.services.vector_store import QdrantVectorStore, point_id


class FakeQdrantClient:
    def __init__(self, names: list[str] | None = None) -> None:
        self.names = names or []
        self.created: list[str] = []
        self.indexed: list[str] = []
        self.points: list[object] = []
        self.deleted: object | None = None
        self.closed = False

    async def get_collections(self) -> SimpleNamespace:
        return SimpleNamespace(collections=[SimpleNamespace(name=name) for name in self.names])

    async def create_collection(self, name: str, vectors_config: object) -> None:
        del vectors_config
        self.created.append(name)

    async def create_payload_index(self, collection: str, key: str, field_schema: object) -> None:
        del collection, field_schema
        self.indexed.append(key)

    async def upsert(self, collection: str, points: list[object]) -> None:
        del collection
        self.points = points

    async def query_points(self, collection: str, **kwargs: object) -> SimpleNamespace:
        del collection, kwargs
        point = SimpleNamespace(
            id="1",
            payload={"document_id": "doc", "filename": "f.txt", "chunk_index": 0, "text": "data"},
            score=0.8,
        )
        return SimpleNamespace(points=[point])

    async def delete(self, collection: str, points_selector: object) -> None:
        del collection
        self.deleted = points_selector

    async def close(self) -> None:
        self.closed = True


@pytest.mark.asyncio
async def test_qdrant_adapter_collection_upsert_search_delete_and_close() -> None:
    store = object.__new__(QdrantVectorStore)
    client = FakeQdrantClient()
    store._client = client
    store._collection = "docs"
    store._dimensions = 3

    await store.ensure_collection()
    assert client.created == ["docs"]
    assert client.indexed == ["document_id"]
    await store.upsert(
        [
            (
                point_id("doc", 0),
                [1.0, 0.0, 0.0],
                {"document_id": "doc", "filename": "f.txt", "chunk_index": 0, "text": "data"},
            )
        ]
    )
    hits = await store.search([1.0, 0.0, 0.0], 4, 0.2)
    assert hits[0].filename == "f.txt"
    await store.delete_by_document("doc")
    assert client.deleted is not None
    assert await store.ping()
    await store.close()
    assert client.closed


@pytest.mark.asyncio
async def test_qdrant_adapter_does_not_recreate_existing_collection() -> None:
    store = object.__new__(QdrantVectorStore)
    client = FakeQdrantClient(["docs"])
    store._client = client
    store._collection = "docs"
    store._dimensions = 3
    await store.ensure_collection()
    assert client.created == []
    assert client.indexed == ["document_id"]
