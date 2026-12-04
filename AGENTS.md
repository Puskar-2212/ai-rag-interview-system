# AGENTS.md: Full-Stack RAG Assistant (Monorepo)

> You are an autonomous coding agent. Build this entire system from scratch in the current repository: a FastAPI backend, a React frontend, and the infrastructure that ties them together. This root file governs the **whole system**. Detailed requirements live in two child specs:
>
> - `backend/AGENTS.md`: API service (ingestion, RAG, booking)
> - `frontend/AGENTS.md`: web client
>
> Read all three before writing code. Where the root file and a child spec disagree, the **root file wins**. Do not ask clarifying questions; use the defaults stated in these files and record decisions in the README.

---

## 1. Project Summary

A document-grounded conversational assistant. Users upload PDF or TXT files, which are chunked, embedded, and indexed. They then chat with an assistant that answers from those documents, remembers the conversation, and can book interviews through natural dialogue. Bookings are stored and viewable.

This is a **portfolio project**. It must look and feel like a carefully engineered product: clean architecture, strict typing, tests, CI, one-command startup, and polished documentation. A reviewer should be able to clone it, run one command, and have a working system in minutes.

---

## 2. Architecture

```
                  Browser
                     |
                     v
        +-------------------------+
        |  web (nginx)            |   serves built React app
        |  :8080                  |   proxies /api and /health
        +------------+------------+
                     |
                     v
        +-------------------------+
        |  api (FastAPI)          |   :8000 (also exposes /docs)
        |  ingestion | chat | RAG |
        +----+--------+--------+--+
             |        |        |
             v        v        v
        Postgres    Redis    Qdrant        OpenAI (LLM + embeddings)
        metadata,   chat     vectors
        bookings    memory
```

Responsibilities:

| Component | Responsibility |
|---|---|
| `web` | Static React build, reverse proxy to `api`, SPA fallback routing |
| `api` | All business logic: extraction, chunking, embeddings, retrieval, LLM calls, booking |
| `postgres` | Document metadata and bookings |
| `redis` | Chat history and booking drafts |
| `qdrant` | Chunk vectors and payload |

The browser only ever talks to `web`. In production-style compose, `api` is reachable by the browser only through the `/api` proxy path (port 8000 is additionally published for OpenAPI docs and debugging).

---

## 3. Monorepo Layout

```
.
├── AGENTS.md                    # this file
├── README.md                    # portfolio-grade project readme
├── Makefile                     # top-level developer commands
├── docker-compose.yml           # full system
├── docker-compose.dev.yml       # dev overrides (hot reload, exposed ports)
├── .env.example                 # single env file consumed by compose
├── .gitignore
├── .editorconfig
├── .github/
│   └── workflows/
│       └── ci.yml
├── backend/                     # see backend/AGENTS.md
│   └── AGENTS.md
├── frontend/                    # see frontend/AGENTS.md
│   └── AGENTS.md
├── samples/
│   └── company-faq.txt          # demo document for the walkthrough
├── scripts/
│   ├── smoke.sh                 # end-to-end curl smoke test
│   └── seed_demo.sh             # ingests samples/ through the API
└── docs/
    ├── architecture.md          # Mermaid diagrams and design notes
    ├── api.md                   # endpoint reference with examples
    ├── decisions.md             # short ADR-style decision log
    └── screenshots/             # populated after the UI is working
```

---

## 4. Build Strategy

Work in phases. Complete and verify each phase before starting the next. Commit after each numbered step with conventional commits and a scope (`feat(backend): ...`, `feat(frontend): ...`, `chore(infra): ...`, `docs: ...`, `test(backend): ...`).

### Phase A: Foundation
1. `chore(infra): monorepo scaffolding`: root files, `.gitignore`, `.editorconfig`, empty `backend/` and `frontend/` with their child specs in place.

### Phase B: Backend
2. Build the backend following `backend/AGENTS.md` Build Order, steps 1 to 14. Skip any docker-compose work inside `backend/`; compose lives at the repo root (section 6).
3. Verify with the backend's own Definition of Done before moving on, using `docker compose up` for postgres, redis, qdrant and `api` only.

### Phase C: Frontend
4. Build the frontend following `frontend/AGENTS.md` Build Order, steps 1 to 12, against the running backend.
5. Add `frontend/Dockerfile` and `frontend/nginx.conf` (section 6.2).

### Phase D: Integration and infrastructure
6. `chore(infra): root docker-compose with web, api, postgres, qdrant, redis`
7. `feat(infra): dev compose overrides and Makefile`
8. `chore(infra): GitHub Actions CI`
9. `feat(scripts): smoke test and demo seed`
10. `docs: architecture, API reference, decision log`
11. `docs: root README with screenshots`
12. `chore: final polish and full verification` (section 11)

---

## 5. Integration Contract

The backend OpenAPI schema is the **source of truth** for the API.

- Export it to `docs/openapi.json` via a Makefile target `make openapi` (runs a small script in `backend/` that dumps `app.openapi()`). Commit the file.
- The frontend's `zod` schemas in `frontend/src/lib/api/schemas.ts` must match this file. Add a frontend test that loads `docs/openapi.json` and asserts the key response fields used by the UI (chat, documents, bookings) exist with the expected types. This catches drift between the two halves.
- Error format is consistent across the system: `{"error": {"code": "...", "message": "..."}}`. The frontend surfaces `message` to users and logs `code`.
- No backend changes are required for the UI beyond what `backend/AGENTS.md` already specifies. The backend CORS allow-list is configurable via `CORS_ALLOW_ORIGINS` (default empty). The UI avoids CORS entirely through the Vite dev proxy and the nginx proxy.

---

## 6. Infrastructure

### 6.1 `docker-compose.yml` (root)

Services:

| Service | Image / build | Ports | Notes |
|---|---|---|---|
| `web` | build `./frontend` | `8080:80` | depends on `api` healthy |
| `api` | build `./backend` | `8000:8000` | runs `alembic upgrade head`, then Uvicorn; depends on healthy postgres, redis, qdrant |
| `postgres` | `postgres:16-alpine` | internal only | named volume, healthcheck via `pg_isready` |
| `redis` | `redis:7-alpine` | internal only | healthcheck via `redis-cli ping`, AOF off, `maxmemory-policy allkeys-lru` |
| `qdrant` | `qdrant/qdrant` (pinned tag) | internal only | named volume, healthcheck on `/readyz` |

Requirements:
- Single `.env` at the repo root, passed via `env_file`. `OPENAI_API_KEY` is the only value the user must provide.
- Pin image tags (no `latest`).
- All containers run as non-root where the image supports it. Add `restart: unless-stopped`.
- Startup command for a new user: `cp .env.example .env`, set `OPENAI_API_KEY`, then `docker compose up --build`. App at `http://localhost:8080`, API docs at `http://localhost:8000/docs`.

### 6.2 Frontend container

- `frontend/Dockerfile`: multi-stage. Stage 1 `node:20-alpine` builds with `npm ci && npm run build`. Stage 2 `nginx:alpine` serves `dist/`.
- `frontend/nginx.conf`:
  - serve static assets with long-lived cache headers (hashed filenames), `index.html` with `no-cache`
  - SPA fallback: unknown paths return `index.html`
  - `location /api/` and `location /health` proxy to `http://api:8000`, with sensible timeouts (`proxy_read_timeout 120s` since LLM calls can be slow)
  - gzip enabled, basic security headers (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`)

### 6.3 `docker-compose.dev.yml`

Overrides for local development: publish postgres, redis, and qdrant ports to localhost, mount `backend/` into the `api` container with `uvicorn --reload`. The frontend is run on the host with `npm run dev` (Vite proxy to `localhost:8000`).

### 6.4 Makefile (root)

Targets: `up`, `down`, `dev-deps` (start only postgres, redis, qdrant), `backend-dev`, `frontend-dev`, `test` (both), `lint` (both), `typecheck` (both), `format`, `openapi`, `seed`, `smoke`, `clean`. Each target has a one-line comment; `make help` lists them.

### 6.5 Continuous integration (`.github/workflows/ci.yml`)

Triggers on push and pull request. Jobs run in parallel:

1. **backend**: set up Python 3.11, install dependencies with caching, run `ruff check`, `ruff format --check`, `mypy --strict app`, `pytest --cov`.
2. **frontend**: set up Node 20 with npm cache, run `npm ci`, `lint`, `typecheck`, `test`, `build`.
3. **docker**: build both images (no push) to catch Dockerfile breakage; `docker compose config` validates the compose file.
4. **contract**: regenerate `docs/openapi.json` and fail if the committed file differs.

Add status badges for the CI workflow to the README.

---

## 7. Demo Content and Scripts

- `samples/company-faq.txt`: a realistic fictional company FAQ of 600 to 900 words (products, pricing tiers, support hours, refund policy, security practices, onboarding steps). Written in plain, professional prose with clear sentence boundaries so both chunking strategies behave well. No real company names, no emojis.
- `scripts/seed_demo.sh`: waits for `/health`, uploads the sample through `POST /api/v1/ingest`, prints the document id and chunk count.
- `scripts/smoke.sh`: against a running stack, checks `/health`, ingests the sample with both strategies, asks two chat questions (the second a follow-up that depends on the first), then runs a full booking conversation and confirms the booking appears in `GET /api/v1/bookings`. Exits non-zero on any failure. Uses only `curl` and `jq`.

---

## 8. Root README.md (portfolio-grade)

Write for a hiring manager skimming for 60 seconds, then an engineer reading for 10 minutes. No emojis, no filler.

Required sections in order:
1. **Title and one-sentence description**, plus CI badge.
2. **Screenshots**: Chat, Documents, Bookings (light theme; one dark theme shot). Images stored in `docs/screenshots/` and linked relatively. Capture them with a small Playwright script at `scripts/capture_screenshots.mjs` run against the seeded stack, and commit the PNGs.
3. **Features**: short bullet list, behaviors not buzzwords.
4. **Architecture**: the diagram from section 2 (as Mermaid) and a two-paragraph explanation of the data flow for ingestion and for a chat turn.
5. **Tech stack**: a table with each technology and the reason it was chosen.
6. **Quick start**: three commands, expected URLs.
7. **Local development**: running backend and frontend on the host with hot reload.
8. **Project structure**: annotated tree.
9. **Design decisions**: the two chunking strategies and tradeoffs, hand-written RAG pipeline versus framework chains, Redis memory design, booking flow as a validated state machine, double-booking prevention, contract testing between halves.
10. **Testing and quality**: how to run everything, what is covered, typing and lint standards.
11. **Limitations and next steps**: honest list (authentication, streaming responses, background ingestion queue, reranking, multi-tenant isolation, observability).

---

## 9. Cross-Cutting Standards

- **Typing end to end.** Backend: `mypy --strict`. Frontend: TypeScript `strict`. Shared shapes are validated at runtime on the frontend with `zod`.
- **One style per language.** `ruff` for Python, ESLint and Prettier for TypeScript. `.editorconfig` at the root for indentation and line endings.
- **Secrets.** Only `.env.example` is committed. Never log secrets or full document text. The frontend never receives or stores API keys.
- **Observability baseline.** Backend emits structured JSON logs with a request id; nginx forwards `X-Request-ID` so a request can be traced from browser to API.
- **Dependency hygiene.** Pin versions; no unused dependencies; no dependency added without a reason in `docs/decisions.md`.
- **Naming.** Product name used in the UI sidebar is a neutral placeholder defined once in `frontend/src/config.ts` (default "Docs Assistant"), so it can be changed in one place.
- **No emojis** in code, copy, docs, commit messages, or logs.

---

## 10. Documentation Files

- `docs/architecture.md`: Mermaid sequence diagrams for (a) ingestion, (b) a standard RAG chat turn, (c) a booking turn with tool calling, plus a data-model diagram.
- `docs/api.md`: every endpoint with request and response examples as `curl` plus JSON, and the error format.
- `docs/decisions.md`: 8 to 12 short entries in the form Context, Decision, Consequence (for example: Qdrant over pgvector, hand-written RAG, Redis for drafts, nginx proxy instead of CORS, Radix primitives instead of a component kit).

---

## 11. Definition of Done (whole system)

- [ ] From a clean clone: `cp .env.example .env`, set `OPENAI_API_KEY`, `docker compose up --build`, and the app is usable at `http://localhost:8080` with no further steps.
- [ ] `scripts/seed_demo.sh` and `scripts/smoke.sh` both pass against the running stack.
- [ ] Upload a file in the UI, ask a question, ask a follow-up, complete an interview booking, and see it in the Bookings view.
- [ ] Backend DoD in `backend/AGENTS.md` is fully met.
- [ ] Frontend DoD in `frontend/AGENTS.md` is fully met.
- [ ] CI workflow passes all four jobs; `docs/openapi.json` matches the live schema.
- [ ] No FAISS, Chroma, or `RetrievalQAChain` anywhere.
- [ ] README complete with real screenshots; docs files present and accurate.
- [ ] Git history is incremental with scoped conventional commits.

---

## 12. Things to Avoid

- Adding authentication, user accounts, multi-tenancy, or payments. Out of scope.
- Duplicating logic between layers: business rules live in the backend only; the frontend renders state it is given.
- Using different env var names in different places; `.env.example` is the single source.
- Leaving placeholder text, TODOs, dead code, or commented-out blocks.
- Putting build artifacts, `node_modules`, `.env`, or local data volumes in Git.
