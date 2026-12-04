# backend/AGENTS.md: API Service

> You are an autonomous coding agent. Build the backend service in the `backend/` directory of the monorepo. All paths in this file are relative to `backend/` unless stated otherwise. The root `AGENTS.md` governs cross-service concerns (docker-compose, CI, root README, demo scripts) and wins on any conflict. Read this whole file first, then follow the **Build Order** section. Do not ask clarifying questions; where something is unspecified, use the defaults stated here and note the decision in the README.

---

## 1. Goal

Build a backend with **two REST APIs** using **FastAPI**:

1. **Document Ingestion API**: upload `.pdf` / `.txt` files, extract text, chunk with one of two selectable strategies, generate embeddings, store vectors in **Qdrant**, and save document metadata in a **SQL database**.
2. **Conversational RAG API**: a **custom** RAG pipeline with **Redis** chat memory, multi-turn handling, and **interview booking** (name, email, date, time) driven by an LLM, with bookings persisted in the SQL database.

This service is the core of a portfolio full-stack system, and the same engineering bar applies as in a hiring task: code quality, typing, modularity, tests, and a clear README matter as much as functionality.

---

## 2. Hard Constraints (never violate)

- **No FAISS. No Chroma.**
- **No `RetrievalQAChain`** or any prebuilt LangChain/LlamaIndex retrieval-QA chain. The RAG pipeline must be hand-written (retrieve, build prompt, call LLM, store memory). Avoid LangChain entirely unless a tiny utility is truly needed (prefer not).
- **No UI inside the backend service** (no HTML pages, no Streamlit/Gradio, no static file serving). It exposes only REST APIs plus auto-generated OpenAPI docs. The web client lives in `frontend/`.
- Vector store must be **Qdrant** (via `qdrant-client`).
- Chat memory must be **Redis**.
- Clean, modular code following industry standards: **full type annotations everywhere**, passing `mypy --strict`, formatted/linted with `ruff`.
- No secrets in the repo. All config from environment variables.

---

## 3. Tech Stack (use exactly this unless blocked)

| Concern | Choice |
|---|---|
| Language | Python 3.11+ |
| Web framework | FastAPI + Uvicorn |
| Validation / settings | Pydantic v2, `pydantic-settings` |
| SQL DB | PostgreSQL 16 with SQLAlchemy 2.0 (async, `asyncpg`) |
| Migrations | Alembic (one initial migration) |
| Vector DB | Qdrant (`qdrant-client`, async client) |
| Cache / chat memory | Redis (`redis.asyncio`) |
| PDF extraction | `pypdf` |
| LLM + embeddings | OpenAI (`openai` async SDK), behind provider-agnostic interfaces |
| Testing | `pytest`, `pytest-asyncio`, `httpx` (ASGI test client) |
| Tooling | `ruff`, `mypy`, `pre-commit` (optional) |
| Packaging | `pyproject.toml` (plus a pinned `requirements.txt` generated from it is acceptable) |
| Container | `Dockerfile` for the service (the system-wide `docker-compose.yml` lives at the repo root) |

Defaults: LLM model `gpt-4o-mini`, embedding model `text-embedding-3-small` (1536 dims). Both configurable via env.

---

## 4. Repository Layout

Relative to `backend/`:

```
backend/
├── AGENTS.md
├── README.md
├── pyproject.toml
├── Dockerfile
├── .dockerignore
├── scripts/
│   └── export_openapi.py          # dumps app.openapi() to ../docs/openapi.json
├── alembic.ini
├── migrations/
│   └── versions/
├── app/
│   ├── __init__.py
│   ├── main.py                    # app factory, lifespan, router registration
│   ├── core/
│   │   ├── config.py              # Settings (pydantic-settings)
│   │   ├── exceptions.py          # domain exceptions + FastAPI handlers
│   │   └── logging.py             # structured logging setup
│   ├── api/
│   │   ├── deps.py                # dependency providers (DI)
│   │   └── v1/
│   │       ├── router.py
│   │       ├── ingestion.py       # POST /ingest, GET /documents
│   │       ├── chat.py            # POST /chat, DELETE /chat/{session_id}
│   │       └── bookings.py        # GET /bookings
│   ├── schemas/
│   │   ├── ingestion.py
│   │   ├── chat.py
│   │   └── booking.py
│   ├── models/
│   │   ├── base.py                # DeclarativeBase
│   │   ├── document.py
│   │   └── booking.py
│   ├── db/
│   │   └── session.py             # async engine, sessionmaker, get_session
│   ├── repositories/
│   │   ├── document_repo.py
│   │   └── booking_repo.py
│   └── services/
│       ├── extraction.py          # TextExtractor protocol + pdf/txt impls
│       ├── chunking.py            # Chunker ABC + 2 strategies + factory
│       ├── embeddings.py          # EmbeddingClient protocol + OpenAI impl
│       ├── vector_store.py        # VectorStore protocol + Qdrant impl
│       ├── llm.py                 # LLMClient protocol + OpenAI impl (tool calling)
│       ├── memory.py              # ChatMemory (Redis)
│       ├── booking_flow.py        # draft state, validation, persistence
│       ├── rag.py                 # custom RAG pipeline
│       ├── ingestion_service.py   # orchestrates ingestion
│       └── chat_service.py        # orchestrates a chat turn
└── tests/
    ├── conftest.py
    ├── fakes.py                   # FakeEmbeddingClient, FakeLLM, FakeVectorStore, fakeredis
    ├── test_chunking.py
    ├── test_extraction.py
    ├── test_booking_flow.py
    ├── test_memory.py
    ├── test_rag.py
    ├── test_ingestion_api.py
    └── test_chat_api.py
```

---

## 5. Configuration (`app/core/config.py`)

Use `pydantic-settings` `BaseSettings`, loaded from env / `.env`. Provide `.env.example` with every key.

```
APP_ENV=local
LOG_LEVEL=INFO

DATABASE_URL=postgresql+asyncpg://postgres:postgres@postgres:5432/palmmind
REDIS_URL=redis://redis:6379/0
QDRANT_URL=http://qdrant:6333
QDRANT_API_KEY=
QDRANT_COLLECTION=documents

OPENAI_API_KEY=
LLM_MODEL=gpt-4o-mini
EMBEDDING_MODEL=text-embedding-3-small
EMBEDDING_DIMENSIONS=1536

CHAT_HISTORY_MAX_MESSAGES=20
CHAT_SESSION_TTL_SECONDS=86400
BOOKING_DRAFT_TTL_SECONDS=3600
RETRIEVAL_TOP_K=4
RETRIEVAL_MIN_SCORE=0.2
MAX_UPLOAD_MB=10
CORS_ALLOW_ORIGINS=
```

`CORS_ALLOW_ORIGINS` is a comma-separated list, empty by default. When non-empty, enable FastAPI `CORSMiddleware` for those origins only. The frontend normally does not need it (it uses a dev proxy and an nginx proxy).

Expose a cached `get_settings()` dependency.

---

## 6. Data Models

### SQL (SQLAlchemy 2.0, `Mapped[...]` typed style)

**`documents`**
| column | type | notes |
|---|---|---|
| `id` | UUID PK | |
| `filename` | str | original name |
| `content_type` | str | |
| `file_size_bytes` | int | |
| `chunking_strategy` | str | `fixed` or `sentence` |
| `num_chunks` | int | |
| `num_characters` | int | |
| `embedding_model` | str | |
| `created_at` | timestamptz | default now |

**`bookings`**
| column | type | notes |
|---|---|---|
| `id` | UUID PK | |
| `session_id` | str | indexed |
| `name` | str | |
| `email` | str | |
| `interview_date` | date | |
| `interview_time` | time | |
| `created_at` | timestamptz | default now |

Add a unique constraint on `(email, interview_date, interview_time)` to prevent double bookings, and return HTTP 409 when violated.

### Qdrant

- One collection (`QDRANT_COLLECTION`), cosine distance, vector size from `EMBEDDING_DIMENSIONS`. Create it on startup (lifespan) if missing.
- Point ID: deterministic UUID5 from `f"{document_id}:{chunk_index}"`.
- Payload: `document_id`, `chunk_index`, `text`, `filename`, `chunking_strategy`.
- Create a payload index on `document_id`.

### Redis keys

- `chat:{session_id}`: list of JSON messages `{"role": "user"|"assistant", "content": str}`; trim to `CHAT_HISTORY_MAX_MESSAGES`; refresh TTL on every write.
- `booking:{session_id}`: JSON of the partial booking draft `{name, email, date, time}` with TTL `BOOKING_DRAFT_TTL_SECONDS`.

---

## 7. API Specification

Base prefix: `/api/v1`. All responses are JSON. Include OpenAPI docs at `/docs`.

### 7.1 `POST /api/v1/ingest` (multipart/form-data)

Form fields:
- `file`: required, `.pdf` or `.txt`
- `chunking_strategy`: enum `fixed` | `sentence`, default `fixed`

Behavior:
1. Validate extension and size (`MAX_UPLOAD_MB`). Return 400 for unsupported type, 413 for too large.
2. Extract text (PDF via `pypdf`, TXT decoded as UTF-8 with fallback). If no text is extracted, return 422.
3. Chunk using the selected strategy.
4. Embed chunks in batches (batch size 64).
5. Upsert to Qdrant.
6. Insert the metadata row in Postgres.
7. If any step after the Qdrant upsert fails, delete the upserted points (best-effort compensation) and re-raise.

Response `201`:
```json
{
  "document_id": "uuid",
  "filename": "doc.pdf",
  "chunking_strategy": "fixed",
  "num_chunks": 42,
  "num_characters": 31000
}
```

Also implement `GET /api/v1/documents` (list metadata, paginated with `limit`/`offset`).

### 7.2 `POST /api/v1/chat`

Request:
```json
{ "session_id": "abc-123", "message": "What does the document say about pricing?" }
```

Response `200`:
```json
{
  "session_id": "abc-123",
  "answer": "…",
  "sources": [
    { "document_id": "uuid", "filename": "doc.pdf", "chunk_index": 3, "score": 0.81 }
  ],
  "booking": {
    "status": "none | collecting | confirmed",
    "missing_fields": ["email", "time"],
    "booking_id": null
  }
}
```

Also implement `DELETE /api/v1/chat/{session_id}` (clears history and booking draft, returns 204).

### 7.3 `GET /api/v1/bookings`

List stored bookings (paginated). Optional `email` filter.

### 7.4 `GET /health`

Checks Postgres, Redis, and Qdrant connectivity. Returns per-dependency status.

---

## 8. Core Logic Requirements

### 8.1 Chunking (Strategy pattern, in `services/chunking.py`)

Define `class Chunker(ABC)` with `def chunk(self, text: str) -> list[str]`. Implement:

1. **`FixedSizeChunker`**: character windows, `size=800`, `overlap=100`; strip and skip empty chunks. Validate `overlap < size`.
2. **`SentenceChunker`**: split on sentence boundaries (regex `(?<=[.!?])\s+`), then greedily pack sentences up to `max_chars=800`; a single sentence longer than `max_chars` is hard-split. Add 1 sentence of overlap between chunks.

`ChunkingStrategy(str, Enum)` with `FIXED` and `SENTENCE`, and `get_chunker(strategy) -> Chunker` factory. Sizes should be configurable via constructor args.

### 8.2 Embeddings & vector store

- `EmbeddingClient` is a `Protocol` with `async embed(texts: list[str]) -> list[list[float]]` and `async embed_one(text: str) -> list[float]`. OpenAI implementation with batching and retries (tenacity or a small custom backoff).
- `VectorStore` is a `Protocol` with `upsert`, `search(vector, top_k, min_score) -> list[SearchHit]`, `delete_by_document`, `ensure_collection`, `ping`. Qdrant implementation using `AsyncQdrantClient`.
- `SearchHit` is a frozen dataclass or Pydantic model: `document_id`, `filename`, `chunk_index`, `text`, `score`.

### 8.3 Custom RAG pipeline (`services/rag.py`)

Implement manually, no chain abstractions. For each chat turn:

1. **Load history** from Redis (last N messages).
2. **Condense query**: if history is non-empty, ask the LLM to rewrite the latest user message into a standalone question using the history (handles "what about its price?"). If history is empty, use the message as is.
3. **Retrieve**: embed the standalone question, search Qdrant with `RETRIEVAL_TOP_K` and `RETRIEVAL_MIN_SCORE`.
4. **Build prompt**: system prompt + numbered context blocks (`[1] filename#chunk: text`) + history + user message.
5. **Generate**: call the LLM. The system prompt must instruct it to answer only from context, say it doesn't know when the context is insufficient, and cite sources like `[1]`.
6. **Persist**: append the user and assistant turns to Redis.
7. Return the answer plus sources.

Keep prompts in a dedicated module/constants (`services/prompts.py`), not inline in logic.

### 8.4 Interview booking (LLM-driven)

Use the LLM's **tool/function calling**. Define tool `update_booking_details` with optional string args `name`, `email`, `date` (ISO `YYYY-MM-DD`), `time` (24h `HH:MM`), plus a tool `cancel_booking_flow`.

Per-turn orchestration in `ChatService`:

1. Load history and the booking draft (`booking:{session_id}`).
2. Call the LLM with the user message, the history, the current draft, today's date (so "tomorrow" / "next Monday" resolve correctly), and the tools.
3. **If the LLM calls `update_booking_details`**: merge non-null fields into the draft, then validate the merged draft:
   - `name`: non-empty, 2 to 100 chars
   - `email`: valid (`pydantic.EmailStr`)
   - `date`: valid ISO date, **not in the past**
   - `time`: valid `HH:MM`
   - Invalid fields are dropped from the draft and the assistant asks the user to correct them.
4. If fields are still missing, reply by asking **only for the missing fields** (`status = "collecting"`).
5. When all four are valid: show nothing extra, persist the booking to Postgres (handle the unique-constraint conflict by telling the user the slot is taken and asking for another), clear the draft, and reply with a confirmation (`status = "confirmed"`, return `booking_id`).
6. **If no booking tool is called**: run the normal RAG flow (8.3).
7. If a booking draft exists and the user asks an unrelated question, answer it via RAG and then gently remind them the booking is still pending.
8. All turns (including booking turns) are saved to Redis memory.

Booking logic (validation, merge, missing-field computation) lives in `services/booking_flow.py` as pure, easily tested functions/classes, separate from the LLM calls.

### 8.5 LLM client

`LLMClient` Protocol exposing roughly:
- `async complete(messages, system) -> str`
- `async complete_with_tools(messages, system, tools) -> LLMResult` where `LLMResult` has `text: str | None` and `tool_calls: list[ToolCall]`

OpenAI implementation with timeouts and retries. Map provider errors to a domain `LLMError`.

---

## 9. Engineering Standards

- **Typing**: every function and method fully annotated; use `Protocol`, `TypedDict`, `Literal`, and `Annotated` where appropriate. `mypy --strict` must pass with zero errors. No bare `Any` unless wrapping untyped third-party return values (and then narrow immediately).
- **Style**: `ruff` (lint + format), line length 100, docstrings on public classes/functions (Google style, short).
- **Async everywhere** for I/O. Never block the event loop (run `pypdf` extraction via `asyncio.to_thread`).
- **Dependency injection** with FastAPI `Depends`; services receive collaborators via constructors. No global singletons except cached settings and shared client instances created in `lifespan` and stored on `app.state`.
- **Errors**: custom exception hierarchy (`AppError` and subclasses such as `UnsupportedFileTypeError`, `EmptyDocumentError`, `LLMError`, `BookingConflictError`) with exception handlers returning consistent JSON: `{"error": {"code": "...", "message": "..."}}`.
- **Logging**: structured logging, request IDs via middleware, no logging of secrets or full document text.
- **Security basics**: file size limit, extension and content checks, sanitize filenames, never echo secrets, CORS off unless `CORS_ALLOW_ORIGINS` is set.
- **Idempotence & cleanup**: lifespan creates the Qdrant collection if absent; closes clients on shutdown.

---

## 10. Testing Requirements

All tests must run **without network access or real services** using fakes (`FakeEmbeddingClient` returning deterministic vectors, `FakeLLM` with scripted outputs, an in-memory `FakeVectorStore`, `fakeredis`, and SQLite via `aiosqlite` or a test Postgres fixture).

Minimum coverage:
- Chunkers: sizes, overlap, empty input, long single sentence, invalid args.
- Extraction: PDF and TXT happy paths, empty PDF, unsupported extension.
- Booking flow: merge drafts across turns, missing-field computation, past-date rejection, invalid email, duplicate-slot conflict.
- Memory: append/get/trim/TTL/clear.
- RAG: condense-query path vs. no-history path, prompt contains retrieved context, sources returned.
- API: `/ingest` (valid txt, bad extension, strategy selection), `/chat` (single turn, multi-turn, full booking conversation across 3 to 4 turns ending in a stored booking), `/bookings`.

Target at least 80% coverage on `app/services`. Provide `pytest` config in `pyproject.toml`.

---

## 11. Container & Local Run

- `Dockerfile`: multi-stage, slim Python image, non-root user, healthcheck hitting `/health`. The default command runs `alembic upgrade head` and then Uvicorn on port 8000.
- `scripts/export_openapi.py`: writes the OpenAPI schema to `../docs/openapi.json` (deterministic, sorted keys) for the contract check defined in the root spec.
- The orchestration of postgres, redis, qdrant, and the web client is done by the **root** `docker-compose.yml`. Do not create a compose file inside `backend/`.
- For standalone development, document in `backend/README.md` how to run dependencies via the root `make dev-deps` and start the API with `uvicorn app.main:app --reload`.

---

## 12. backend/README.md (required content)

Short and technical; the root README is the portfolio-facing document.

1. Service overview and module map.
2. Environment variables table.
3. Running locally and running tests, lint, and mypy.
4. API usage with copy-pasteable `curl` examples for: ingest (both strategies), multi-turn chat, a full interview-booking conversation, and listing bookings.
5. Design notes: the two chunking strategies and when to use each, Redis memory design, the booking state machine, double-booking prevention.
6. Known limitations.

---

## 13. Build Order (follow in sequence; commit after each step)

Use small, meaningful commits with scoped conventional messages (`feat(backend):`, `test(backend):`, `chore(backend):`, `docs(backend):`). Run lint, mypy, and tests before each commit.

1. `chore: project scaffolding`: `pyproject.toml`, `.gitignore`, `.env.example`, folder structure, `ruff`/`mypy` config.
2. `feat: config, logging, exceptions`: settings, error handlers, app factory with `/health` stub.
3. `chore(backend): Dockerfile and OpenAPI export script`: image builds and starts against the root compose dependencies.
4. `feat: database layer`: models, async session, Alembic initial migration, repositories.
5. `feat: text extraction and chunking`: with tests.
6. `feat: embeddings and Qdrant vector store`: with fakes and tests.
7. `feat: ingestion API`: service, router, schemas, API tests.
8. `feat: Redis chat memory`: with tests.
9. `feat: LLM client and custom RAG pipeline`: with tests.
10. `feat: interview booking flow`: pure logic, tool calling integration, booking repo, `/bookings`, tests.
11. `feat: chat API`: orchestration, router, schemas, end-to-end conversation tests.
12. `feat: health checks for all dependencies`.
13. `docs(backend): backend README`.
14. `chore(backend): final polish`: full `ruff`, `mypy --strict`, `pytest --cov` green; remove dead code; verify the image builds.

---

## 14. Definition of Done

- [ ] With the root compose dependencies running, the API starts and `/docs` loads; `/health` reports all dependencies healthy.
- [ ] Ingesting a `.pdf` and a `.txt` works with both chunking strategies; vectors appear in Qdrant; metadata row appears in Postgres.
- [ ] Multi-turn chat resolves follow-up questions using Redis history.
- [ ] A user can book an interview through conversation (name, email, date, time), and the booking is stored in Postgres; duplicates are rejected.
- [ ] No FAISS, Chroma, `RetrievalQAChain`, or UI anywhere in the repo or dependencies.
- [ ] `ruff check`, `ruff format --check`, `mypy --strict app`, and `pytest` all pass.
- [ ] `backend/README.md` is complete with working `curl` examples, and `docs/openapi.json` can be regenerated.
- [ ] Git history shows incremental, well-labeled commits.

---

## 15. Things to Avoid

- Do not add features beyond this spec (no auth, no extra endpoints beyond those listed). Do not touch `frontend/`.
- Do not hardcode API keys, URLs, or model names outside settings.
- Do not put business logic in route handlers; keep routers thin and delegate to services.
- Do not leave `TODO` placeholders or stub implementations; every listed feature must work.
- Do not mock the RAG pipeline in production code; only tests may use fakes.
