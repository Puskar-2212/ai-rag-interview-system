from __future__ import annotations

from collections.abc import AsyncIterator
from datetime import UTC, datetime

import pytest
from fakes import FakeEmbeddingClient, FakeVectorStore
from fastapi.testclient import TestClient

from app.api import deps as dependencies
from app.api.deps import get_settings_dependency, get_vector_store
from app.api.v1 import chat as chat_routes
from app.api.v1 import ingestion as ingestion_routes
from app.core.config import Settings
from app.db import session as db_session
from app.db.session import get_session
from app.main import create_app


class FakeSession:
    def __init__(self) -> None:
        self.rows: list[object] = []

    def add(self, row: object) -> None:
        self.rows.append(row)

    async def commit(self) -> None:
        return None

    async def refresh(self, row: object) -> None:
        row.created_at = datetime.now(UTC)

    async def scalars(self, statement: object) -> list[object]:
        del statement
        return list(self.rows)

    async def scalar(self, statement: object) -> int:
        del statement
        return len(self.rows)


class FakeChatService:
    async def chat(self, session_id: str, message: str) -> dict[str, object]:
        del message
        return {
            "session_id": session_id,
            "answer": "A grounded response.",
            "sources": [],
            "booking": {"status": "none", "missing_fields": [], "booking_id": None},
        }

    async def clear(self, session_id: str) -> None:
        del session_id


class FakeConnection:
    async def execute(self, statement: str) -> None:
        assert "SELECT 1" in str(statement)


class FakeConnectionContext:
    async def __aenter__(self) -> FakeConnection:
        return FakeConnection()

    async def __aexit__(self, *args: object) -> None:
        return None


class FakeEngine:
    def connect(self) -> FakeConnectionContext:
        return FakeConnectionContext()


class FakeRedis:
    async def ping(self) -> bool:
        return True


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> TestClient:
    fake_session = FakeSession()
    settings = Settings(openai_api_key="test", max_upload_mb=1)
    vectors = FakeVectorStore()

    async def override_session() -> AsyncIterator[FakeSession]:
        yield fake_session

    monkeypatch.setattr(
        ingestion_routes,
        "OpenAIEmbeddingClient",
        lambda api_key, model: FakeEmbeddingClient(),
    )
    monkeypatch.setattr(
        chat_routes,
        "create_chat_service",
        lambda request, repository, settings: FakeChatService(),
    )
    app = create_app(manage_lifespan=False)
    app.state.vector_store = vectors
    app.dependency_overrides[get_session] = override_session
    app.dependency_overrides[get_settings_dependency] = lambda: settings
    app.dependency_overrides[get_vector_store] = lambda: vectors
    with TestClient(app) as test_client:
        yield test_client


def test_ingestion_endpoint_validates_and_lists_documents(client: TestClient) -> None:
    response = client.post(
        "/api/v1/ingest",
        files={"file": ("faq.txt", b"Pricing is available on the website.", "text/plain")},
        data={"chunking_strategy": "sentence"},
    )
    assert response.status_code == 201
    assert response.json()["chunking_strategy"] == "sentence"
    assert response.json()["num_chunks"] == 1
    listed = client.get("/api/v1/documents?limit=10&offset=0")
    assert listed.status_code == 200
    assert listed.json()["total"] == 1
    assert listed.json()["items"][0]["filename"] == "faq.txt"
    assert response.headers["x-request-id"]


def test_ingestion_endpoint_returns_structured_errors(client: TestClient) -> None:
    response = client.post(
        "/api/v1/ingest",
        files={"file": ("notes.doc", b"text", "application/msword")},
    )
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "unsupported_file_type"
    empty = client.post(
        "/api/v1/ingest",
        files={"file": ("empty.txt", b"  ", "text/plain")},
    )
    assert empty.status_code == 422


def test_chat_and_booking_routes_return_expected_shapes(client: TestClient) -> None:
    chat_response = client.post("/api/v1/chat", json={"session_id": "s1", "message": "Question"})
    assert chat_response.status_code == 200
    assert chat_response.json()["booking"]["status"] == "none"
    assert client.delete("/api/v1/chat/s1").status_code == 204
    bookings = client.get("/api/v1/bookings?limit=5&offset=0")
    assert bookings.status_code == 200
    assert bookings.json() == {"items": [], "total": 0, "limit": 5, "offset": 0}


def test_docs_and_health_endpoints(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    docs = client.get("/docs")
    assert docs.status_code == 200
    assert "swagger-ui" in docs.text
    monkeypatch.setattr(db_session, "get_engine", lambda: FakeEngine())
    monkeypatch.setattr(dependencies, "get_redis", lambda request: FakeRedis())
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json() == {
        "status": "healthy",
        "dependencies": {"postgres": "healthy", "redis": "healthy", "qdrant": "healthy"},
    }
