from __future__ import annotations

import logging
import time
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from starlette.middleware.base import RequestResponseEndpoint
from starlette.responses import Response

from app.core.config import get_settings
from app.core.exceptions import install_exception_handlers
from app.core.logging import configure_logging
from app.db.session import close_database, create_database
from app.services.vector_store import QdrantVectorStore

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    configure_logging(settings.log_level)
    create_database(settings.database_url)
    vector_store = QdrantVectorStore(
        settings.qdrant_url,
        settings.qdrant_api_key,
        settings.qdrant_collection,
        settings.embedding_dimensions,
    )
    await vector_store.ensure_collection()
    app.state.vector_store = vector_store
    yield
    redis_client = getattr(app.state, "redis", None)
    if redis_client is not None:
        await redis_client.aclose()
    await vector_store.close()
    await close_database()


def create_app(*, manage_lifespan: bool = True) -> FastAPI:
    """Create the FastAPI application and register middleware and routes."""
    app = FastAPI(
        title="Docs Assistant API", version="1.0.0", lifespan=lifespan if manage_lifespan else None
    )
    origins = get_settings().cors_origins
    if origins:
        app.add_middleware(
            CORSMiddleware, allow_origins=origins, allow_methods=["*"], allow_headers=["*"]
        )
    install_exception_handlers(app)

    @app.middleware("http")
    async def request_id_middleware(
        request: Request, call_next: RequestResponseEndpoint
    ) -> Response:
        request_id = request.headers.get("X-Request-ID", str(uuid.uuid4()))
        request.state.request_id = request_id
        started_at = time.perf_counter()
        response = await call_next(request)
        response.headers["X-Request-ID"] = request_id
        logger.info(
            "request completed",
            extra={
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status_code": response.status_code,
                "duration_ms": round((time.perf_counter() - started_at) * 1000, 2),
            },
        )
        return response

    @app.get("/health", tags=["health"])
    async def health(request: Request) -> dict[str, object]:
        """Return dependency health status."""
        from app.api.deps import get_redis
        from app.db.session import get_engine

        statuses: dict[str, str] = {
            "postgres": "unavailable",
            "redis": "unavailable",
            "qdrant": "unavailable",
        }
        try:
            async with get_engine().connect() as connection:
                await connection.execute(text("SELECT 1"))
            statuses["postgres"] = "healthy"
        except Exception:
            logger.exception("postgres health check failed")
        try:
            redis_client = get_redis(request)
            await redis_client.ping()
            statuses["redis"] = "healthy"
        except Exception:
            logger.exception("redis health check failed")
        try:
            await request.app.state.vector_store.ping()
            statuses["qdrant"] = "healthy"
        except Exception:
            logger.exception("qdrant health check failed")
        return {
            "status": "healthy"
            if all(value == "healthy" for value in statuses.values())
            else "degraded",
            "dependencies": statuses,
        }

    from app.api.v1.router import router

    app.include_router(router, prefix="/api/v1")
    return app


app = create_app()
