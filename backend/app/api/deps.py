from __future__ import annotations

from functools import lru_cache
from typing import cast

from fastapi import Request
from redis.asyncio import Redis

from app.core.config import Settings, get_settings
from app.services.chat_service import ChatService
from app.services.embeddings import OpenAIEmbeddingClient
from app.services.llm import OpenAILLMClient
from app.services.memory import BookingDraftStore, ChatMemory
from app.services.rag import RAGPipeline
from app.services.vector_store import VectorStore


@lru_cache
def get_redis_client(url: str) -> Redis[str]:
    """Return a cached async Redis client for the configured URL."""
    return Redis.from_url(url, decode_responses=True)


def get_redis(request: Request) -> Redis[str]:
    """Return request application's Redis client."""
    if not hasattr(request.app.state, "redis"):
        request.app.state.redis = get_redis_client(get_settings().redis_url)
    return cast(Redis, request.app.state.redis)  # type: ignore[type-arg]


def get_settings_dependency() -> Settings:
    """Expose application settings to FastAPI dependencies."""
    return get_settings()


def get_vector_store(request: Request) -> VectorStore:
    """Return the lifespan-managed Qdrant store."""
    return cast(VectorStore, request.app.state.vector_store)


def create_chat_service(request: Request, repository: object, settings: Settings) -> ChatService:
    """Build a chat service from shared providers and a per-request repository."""
    from app.repositories.booking_repo import BookingRepository

    redis = get_redis(request)
    embedding = OpenAIEmbeddingClient(settings.openai_api_key, settings.embedding_model)
    vectors = get_vector_store(request)
    llm = OpenAILLMClient(settings.openai_api_key, settings.llm_model)
    rag = RAGPipeline(
        embedding, vectors, llm, settings.retrieval_top_k, settings.retrieval_min_score
    )
    memory = ChatMemory(
        redis, settings.chat_history_max_messages, settings.chat_session_ttl_seconds
    )
    drafts = BookingDraftStore(redis, settings.booking_draft_ttl_seconds)
    return ChatService(llm, rag, memory, drafts, cast(BookingRepository, repository))
