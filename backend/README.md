# Backend service

FastAPI service for document ingestion, document-grounded chat, and interview booking. The backend stores metadata and bookings in PostgreSQL, vectors in Qdrant, and conversation state in Redis.

## Modules

- `app/api/v1`: thin REST route handlers
- `app/services`: extraction, chunking, embedding, retrieval, chat memory, booking flow
- `app/repositories`: SQL persistence operations
- `app/models` and `migrations`: typed SQLAlchemy models and Alembic schema
- `app/core`: settings, logging, domain errors

## Configuration

The root `.env.example` is the canonical environment file. Set `OPENAI_API_KEY`; other defaults work with the root Compose services.

| Variable | Default | Purpose |
|---|---|---|
| `APP_ENV` | `local` | Runtime environment label |
| `LOG_LEVEL` | `INFO` | Log threshold |
| `DATABASE_URL` | `postgresql+asyncpg://postgres:postgres@postgres:5432/palmmind` | PostgreSQL connection |
| `REDIS_URL` | `redis://redis:6379/0` | Redis connection |
| `QDRANT_URL` | `http://qdrant:6333` | Qdrant endpoint |
| `QDRANT_API_KEY` | empty | Optional Qdrant key |
| `QDRANT_COLLECTION` | `documents` | Vector collection |
| `OPENAI_API_KEY` | empty | OpenAI credential |
| `LLM_MODEL` | `gpt-4o-mini` | Chat model |
| `EMBEDDING_MODEL` | `text-embedding-3-small` | Embedding model |
| `EMBEDDING_DIMENSIONS` | `1536` | Qdrant vector width |
| `CHAT_HISTORY_MAX_MESSAGES` | `20` | Redis history bound |
| `CHAT_SESSION_TTL_SECONDS` | `86400` | Chat history expiry |
| `BOOKING_DRAFT_TTL_SECONDS` | `3600` | Booking draft expiry |
| `RETRIEVAL_TOP_K` | `4` | Retrieved chunks |
| `RETRIEVAL_MIN_SCORE` | `0.2` | Minimum vector score |
| `MAX_UPLOAD_MB` | `10` | Upload limit |
| `CORS_ALLOW_ORIGINS` | empty | Optional comma-separated allow-list |

## Local development

Start PostgreSQL, Redis, and Qdrant from the repository root with `make dev-deps`, then start the API from `backend/`:

```powershell
python -m pip install -e ".[test]"
alembic upgrade head
uvicorn app.main:app --reload
```

Run checks from `backend/`:

```powershell
ruff check app tests
ruff format --check app tests
mypy --strict app
pytest --cov
```

## API examples

Ingest using fixed windows:

```sh
curl -F file=@guide.txt -F chunking_strategy=fixed http://localhost:8000/api/v1/ingest
```

Ingest grouped sentences:

```sh
curl -F file=@guide.pdf -F chunking_strategy=sentence http://localhost:8000/api/v1/ingest
```

Ask a question and follow up using the same session id:

```sh
curl -H 'Content-Type: application/json' -d '{"session_id":"demo-1","message":"What are the support hours?"}' http://localhost:8000/api/v1/chat
curl -H 'Content-Type: application/json' -d '{"session_id":"demo-1","message":"What about weekends?"}' http://localhost:8000/api/v1/chat
```

A booking conversation supplies details over successive turns. The model extracts structured details and asks for any missing fields:

```sh
curl -H 'Content-Type: application/json' -d '{"session_id":"booking-1","message":"Book an interview for Ada Lovelace, ada@example.com, 2030-04-16 at 14:30"}' http://localhost:8000/api/v1/chat
curl -H 'Content-Type: application/json' -d '{"session_id":"booking-1","message":"The time should be 15:00"}' http://localhost:8000/api/v1/chat
curl 'http://localhost:8000/api/v1/bookings?limit=20&offset=0'
```

## Design notes

Fixed chunking uses uniform 800-character windows with 100-character overlap; sentence chunking preserves sentence boundaries when possible, hard-splits unusually long sentences, and repeats one sentence between groups. Redis lists retain the latest configured number of user and assistant messages and refresh the session TTL on writes. Booking drafts have a separate TTL and are validated as fields arrive. PostgreSQL enforces a unique `(email, interview_date, interview_time)` constraint to prevent duplicate slots.

## Limitations

The service is single-tenant and has no authentication, streaming, background ingestion queue, reranking, or provider-independent deployment configuration beyond the embedding and LLM interfaces. Relative date interpretation depends on the language model and current date supplied in its booking prompt.
