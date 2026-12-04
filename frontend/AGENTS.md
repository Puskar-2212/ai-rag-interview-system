# frontend/AGENTS.md: Web Client

> You are an autonomous coding agent. Build a production-quality web client in the `frontend/` directory of the monorepo. It consumes the backend described in `backend/AGENTS.md`. All paths here are relative to `frontend/` unless stated otherwise. The root `AGENTS.md` governs cross-service concerns (docker-compose, CI, root README) and wins on any conflict. Do not modify backend code. Read this file fully, then follow the **Build Order**. Where something is unspecified, use the defaults here.

---

## 1. Purpose and Scope

A small, focused client with three views:

1. **Chat**: converse with the RAG assistant, including interview booking.
2. **Documents**: upload `.pdf` / `.txt` files, choose a chunking strategy, see ingested documents.
3. **Bookings**: read-only table of stored interview bookings.

Nothing else. No landing page, no marketing copy, no onboarding tour, no settings page, no auth screens.

---

## 2. Design Principles

The result must read as the work of a senior frontend engineer: restrained, consistent, and deliberate.

- **Quiet interface.** Content first. Few colors, few borders, generous whitespace. One accent color used only for primary actions, focus rings, and active states.
- **Consistency over novelty.** Every spacing, radius, size, and color comes from design tokens. No magic numbers in components.
- **No emojis, anywhere.** Not in copy, labels, placeholders, empty states, or console output. Icons are a single consistent set (Lucide, 1.5px stroke, 16 or 20px).
- **No filler text.** No greetings, taglines, lorem ipsum, "Welcome back", or decorative helper paragraphs. Every string on screen has a function. Empty states are one short line plus, at most, one action.
- **Smooth, not flashy.** Motion is short and purposeful (see section 6). Nothing bounces, pulses endlessly, or draws attention to itself.
- **Every state designed.** Empty, loading, error, disabled, focus, hover, and active states exist for every interactive element.
- **Accessible by default.** WCAG AA contrast, full keyboard operation, visible focus, correct semantics and ARIA, reduced-motion support.

---

## 3. Tech Stack

| Concern | Choice |
|---|---|
| Framework | React 18 + TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`) |
| Build | Vite |
| Styling | Tailwind CSS with design tokens as CSS variables; `clsx` + `tailwind-merge` |
| Primitives | Radix UI (Dialog, Tooltip, Collapsible, RadioGroup, ScrollArea) for accessible behavior |
| Data fetching | TanStack Query v5 |
| Routing | React Router v6 |
| Motion | CSS transitions first; `motion` (Framer Motion) only for list and presence transitions |
| Icons | `lucide-react` |
| Font | Inter, self-hosted via `@fontsource-variable/inter` (no external CDN) |
| Validation | `zod` for parsing API responses |
| Lint / format | ESLint (typescript-eslint strict), Prettier |
| Testing | Vitest + React Testing Library + MSW |

No component library with a preset look (no MUI, Chakra, Ant, shadcn defaults left unstyled). Build a small, cohesive component set on top of Radix.

---

## 4. Backend Integration

- Base URL via `VITE_API_BASE_URL`, default empty string (same origin). In development, use the **Vite dev proxy** (`/api` and `/health` proxied to `http://localhost:8000`). In the containerized system, nginx proxies the same paths to the `api` service. Either way the backend needs no CORS configuration.
- All requests go through one typed client (`src/lib/api/client.ts`) that:
  - parses responses with `zod` schemas,
  - normalizes errors from `{"error": {"code": "...", "message": "..."}}` into an `ApiError` class,
  - supports `AbortSignal`.

Endpoints used:

| Method | Path | Used by |
|---|---|---|
| POST | `/api/v1/ingest` (multipart: `file`, `chunking_strategy`) | Documents |
| GET | `/api/v1/documents?limit&offset` | Documents |
| POST | `/api/v1/chat` `{session_id, message}` | Chat |
| DELETE | `/api/v1/chat/{session_id}` | Chat (new conversation) |
| GET | `/api/v1/bookings?limit&offset&email` | Bookings |
| GET | `/health` | Connection indicator |

Chat response shape:
```ts
{
  session_id: string;
  answer: string;
  sources: { document_id: string; filename: string; chunk_index: number; score: number }[];
  booking: { status: "none" | "collecting" | "confirmed"; missing_fields: string[]; booking_id: string | null };
}
```

**Session handling:** generate `session_id` with `crypto.randomUUID()`, persist in `localStorage`. "New conversation" calls the DELETE endpoint, clears local messages, and issues a new id. Chat messages are held in client state and mirrored to `sessionStorage` so a refresh does not lose the visible thread.

---

## 5. Visual System

### 5.1 Tokens (CSS variables, light and dark)

Define in `src/styles/tokens.css`; map to Tailwind theme. Respect `prefers-color-scheme`, with a manual override stored in `localStorage` (control lives in the sidebar footer).

**Light**
```
--bg:            #FFFFFF
--bg-subtle:     #FAFAFA
--bg-muted:      #F4F4F5
--border:        #E4E4E7
--border-strong: #D4D4D8
--text:          #18181B
--text-muted:    #52525B
--text-faint:    #71717A
--accent:        #2F4BDE
--accent-hover:  #2640BF
--accent-text:   #FFFFFF
--danger:        #C2362B
--success:       #1F7A4D
--focus-ring:    rgba(47, 75, 222, 0.45)
```

**Dark**
```
--bg:            #0E0E10
--bg-subtle:     #141417
--bg-muted:      #1B1B1F
--border:        #27272A
--border-strong: #3F3F46
--text:          #F4F4F5
--text-muted:    #A1A1AA
--text-faint:    #8A8A93
--accent:        #6C84FF
--accent-hover:  #8397FF
--accent-text:   #0E0E10
--danger:        #F0766C
--success:       #4CC38A
--focus-ring:    rgba(108, 132, 255, 0.5)
```

Verify every text/background pair meets AA contrast; adjust the faint text token if any pair fails.

### 5.2 Typography

- Family: Inter Variable, with a system fallback stack. Enable `font-feature-settings: "cv11", "ss01"` and `tabular-nums` for numeric columns.
- Scale (size / line-height): 12/16 caption, 13/20 small, 14/22 body (default), 16/24 large body, 18/28 section title, 22/30 page title.
- Weights: 400 body, 500 labels and buttons, 600 titles only. Never use bold for body emphasis.
- Max line length in chat messages: about 68ch.

### 5.3 Spacing, radius, elevation

- 4px base grid. Allowed spacing steps: 4, 8, 12, 16, 20, 24, 32, 48, 64.
- Radius: 6px controls, 10px cards and message bubbles, 999px only for small pills.
- Elevation: borders, not shadows. A single soft shadow token is permitted only for popovers and dialogs.
- Control heights: 32px (compact), 36px (default), 40px (primary composer actions).

### 5.4 Layout

- App shell: fixed left sidebar (240px, collapses to a 56px icon rail below 1024px, becomes a top bar with a menu dialog below 640px) and a main region.
- Sidebar contents, top to bottom: product name (text only, 14/22, weight 600), nav items (Chat, Documents, Bookings) with icon and label, then at the bottom a connection indicator and theme toggle.
- Main region max width 820px for Chat, 1040px for tables, centered, with 24px to 32px page padding.
- Page header: page title (22/30) with the primary action aligned right on the same row. No subtitle text.

---

## 6. Motion

- Durations: 120ms (hover, press), 180ms (reveal, collapse), 240ms (page and dialog). Easing: `cubic-bezier(0.2, 0, 0, 1)`.
- Animate only `opacity` and `transform` (and `height` via Radix Collapsible). Never animate layout properties directly elsewhere.
- Route changes: 160ms fade with 4px upward translate on the incoming view.
- New chat messages: fade in with 6px translate; the list auto-scrolls smoothly only if the user is already near the bottom.
- Assistant typing state: three dots with a gentle opacity wave, only while a request is in flight.
- Honor `prefers-reduced-motion`: disable translate and wave animations, keep instant opacity changes.

---

## 7. Views in Detail

### 7.1 Chat (`/` and `/chat`)

**Layout:** a scrollable message column and a composer fixed to the bottom of the main region.

- **Header:** title "Chat" and a ghost button "New conversation" (confirmation not required; it is non-destructive to stored data).
- **Messages:**
  - User messages: right-aligned, `--bg-muted` background, 10px radius, no avatar.
  - Assistant messages: left-aligned, no background, plain text with minimal Markdown rendering (paragraphs, lists, inline code, links). Sanitize output; never use `dangerouslySetInnerHTML` with unsanitized content.
  - Citation markers like `[1]` in assistant text render as small clickable superscript-style chips that scroll to and highlight the matching source.
  - No avatars, names, or timestamps in the thread. Show a timestamp only as a tooltip on hover.
- **Sources:** beneath an assistant message, a collapsed "Sources (n)" disclosure (Radix Collapsible). Expanded rows show filename, chunk index, and relevance as a plain percentage. Hide the disclosure entirely when there are no sources.
- **Booking status:** when `booking.status === "collecting"`, show a slim inline panel above the composer listing collected versus missing fields (name, email, date, time) as simple checked or unchecked rows. When `confirmed`, replace it with a single-line confirmation containing the booking reference (first 8 characters of the id) and a link to the Bookings view. Dismiss automatically on the next user message after confirmation.
- **Composer:** auto-growing textarea (1 to 6 rows), `Enter` sends, `Shift+Enter` newline, send button disabled when empty or in flight. Placeholder: "Message". Disabled state while awaiting a response, with the input kept editable so the user can draft.
- **Empty state:** a short single line, "Ask a question about your documents, or request an interview booking." plus nothing else. If there are zero ingested documents (check `/api/v1/documents?limit=1`), show instead: "No documents ingested yet." with a primary link-button "Upload a document".
- **Errors:** failed sends appear as an inline error row under the message with a "Retry" action. Never use `alert()`.
- **Scroll behavior:** pin to bottom on send; on receive, scroll only if the user was within 120px of the bottom; otherwise show a small "Jump to latest" pill.

### 7.2 Documents (`/documents`)

- **Header:** title "Documents" and primary button "Upload".
- **Upload dialog (Radix Dialog):**
  - Dropzone with dashed border; also clickable and keyboard accessible. Accepts `.pdf` and `.txt`, rejects others inline with a specific message; enforces the size limit client-side (10 MB).
  - Chunking strategy as a segmented control (Radix RadioGroup): "Fixed size" and "Sentence". One-line helper text beneath each option (fixed: "Uniform character windows with overlap"; sentence: "Groups whole sentences up to a size limit").
  - Selected file shows name and size with a remove control.
  - Primary "Ingest" button shows an inline spinner and "Ingesting" label while pending; on success, close the dialog and show a toast "Ingested filename.pdf, 42 chunks"; on error, show the API message inside the dialog.
- **Table:** columns Filename, Strategy, Chunks, Characters, Ingested (relative time with absolute time in tooltip). Right-align numeric columns, tabular numerals, sticky header, 44px row height, row hover `--bg-subtle`. Paginate with Previous / Next controls and a "Showing x to y" label.
- **States:** skeleton rows while loading (5 rows, no shimmer, just muted blocks fading between two opacities), empty state "No documents yet." with the Upload button, error state with a Retry button.

### 7.3 Bookings (`/bookings`)

- **Header:** title "Bookings". A single search input filtering by email (debounced 300ms) on the right.
- **Table:** columns Name, Email, Date, Time, Reference, Created. Format dates with `Intl.DateTimeFormat` using the browser locale; times in 24h unless the locale prefers 12h. Reference column shows the first 8 characters of the id in a monospaced font, with a copy-on-click control and a tooltip confirmation.
- Same loading, empty ("No bookings found."), error, and pagination patterns as Documents.

---

## 8. Component Inventory (build once, reuse)

`Button` (primary, secondary, ghost, destructive; sizes), `IconButton`, `Input`, `Textarea`, `SegmentedControl`, `Dialog`, `Tooltip`, `Toast` (single stacked region, auto-dismiss 4s, pausable on hover), `Table` primitives, `Skeleton`, `EmptyState`, `InlineError`, `Spinner`, `Badge`, `Disclosure`, `Sidebar`, `PageHeader`, `ThemeToggle`, `ConnectionIndicator`.

Rules:
- Components are typed with explicit prop interfaces, forward refs where relevant, and expose `className` for composition.
- Variants via a small `cva`-style helper or typed maps; no inline styles except for dynamic measurements.
- Each component has a focus-visible style using `--focus-ring` (2px ring, 2px offset).

`ConnectionIndicator`: polls `/health` every 30s (and on window focus). Shows a small dot plus the text "Connected" or "Unavailable". Not animated. Tooltip lists per-dependency status.

---

## 9. Code Organization

```
frontend/
├── AGENTS.md
├── README.md
├── Dockerfile                 # multi-stage: node build, nginx serve
├── nginx.conf                 # SPA fallback, /api and /health proxy to api:8000
├── .dockerignore
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.ts
├── postcss.config.js
├── .env.example
├── eslint.config.js
├── .prettierrc
└── src/
    ├── main.tsx
    ├── App.tsx                    # router + providers
    ├── styles/
    │   ├── tokens.css
    │   └── globals.css
    ├── config.ts                  # product name and constants, defined once
    ├── lib/
    │   ├── api/
    │   │   ├── client.ts
    │   │   ├── schemas.ts         # zod schemas + inferred types
    │   │   ├── chat.ts
    │   │   ├── documents.ts
    │   │   ├── bookings.ts
    │   │   └── health.ts
    │   ├── cn.ts
    │   ├── format.ts              # dates, bytes, percentages
    │   └── session.ts             # session id handling
    ├── hooks/
    │   ├── useChat.ts
    │   ├── useTheme.ts
    │   ├── useDebounce.ts
    │   └── useStickToBottom.ts
    ├── components/
    │   ├── ui/                    # design-system primitives (section 8)
    │   └── layout/                # AppShell, Sidebar
    ├── features/
    │   ├── chat/                  # ChatView, MessageList, Message, Composer, SourcesDisclosure, BookingStatusPanel
    │   ├── documents/             # DocumentsView, UploadDialog, DocumentsTable
    │   └── bookings/              # BookingsView, BookingsTable
    └── test/
        ├── setup.ts
        └── handlers.ts            # MSW handlers
```

Standards:
- Feature folders own their components and hooks; shared code lives in `components/ui` and `lib`.
- No `any`. API types are inferred from zod schemas, never hand-duplicated.
- Server state lives in TanStack Query; local UI state in components; no global state library.
- Colocate small components; keep files under about 200 lines.
- Use semantic HTML: `main`, `nav`, `table` with proper `th scope`, `button` not clickable `div`.
- Lazy-load the Documents and Bookings routes.

---

## 10. Accessibility Checklist

- Skip-to-content link; landmarks for nav and main.
- Chat thread uses `role="log"` with `aria-live="polite"`; the typing state is announced once.
- Dialogs trap focus, restore focus on close, and close on `Escape`.
- All icon-only buttons have `aria-label` and tooltips.
- Tables have captions (visually hidden) and sortable or interactive headers are real buttons.
- Color is never the only signal (status uses text plus icon).
- Verified keyboard path through every flow: send message, open and complete upload, paginate tables.

---

## 11. Performance

- Code-split by route; no dependency over ~30kB gzipped without justification.
- Memoize message items; avoid re-rendering the whole thread on each keystroke.
- Debounced search, request cancellation on unmount and on superseded queries.
- Target Lighthouse (desktop) of 95 or above for Performance, Accessibility, and Best Practices.

---

## 12. Testing

Using Vitest, React Testing Library, and MSW (no real network):

- `api/client`: error normalization, schema failure handling.
- Chat: sends message and renders reply; citation chip focuses the source; booking panel shows collecting then confirmed states; failed send shows Retry; `Shift+Enter` versus `Enter` behavior.
- Upload dialog: rejects bad extension and oversize files; submits with the selected strategy; shows server error.
- Tables: loading, empty, error, pagination, email filter debounce.
- Theme: respects system preference and persists manual override.

---

## 13. Scripts and Tooling

`package.json` scripts: `dev`, `build`, `preview`, `lint`, `typecheck`, `format`, `test`. `npm run build` must pass `tsc --noEmit` with zero errors and zero ESLint warnings.

Provide `frontend/README.md` with: setup, env vars, how the dev proxy works, scripts, folder map, and the design token reference. Keep it short and factual.

---

## 14. Build Order (commit after each step)

1. `chore(frontend): scaffold Vite, TypeScript, Tailwind, ESLint, Prettier`
2. `feat(frontend): design tokens, typography, theme handling`
3. `feat(frontend): ui primitives (Button, Input, Dialog, Tooltip, Toast, Table, Skeleton, etc.)`
4. `feat(frontend): app shell, sidebar, routing, connection indicator`
5. `feat(frontend): typed API client and zod schemas`
6. `feat(frontend): documents view with upload dialog and table`
7. `feat(frontend): bookings view`
8. `feat(frontend): chat view (messages, composer, sources, booking status)`
9. `feat(frontend): motion polish and reduced-motion support`
10. `test(frontend): unit and integration tests`
11. `docs(frontend): README and token reference`
12. `chore(frontend): accessibility and performance pass`
13. `chore(frontend): Dockerfile and nginx.conf` (static build served by nginx, SPA fallback, `/api` and `/health` proxied to `api:8000` with a 120s read timeout, gzip, long-lived caching for hashed assets, `no-cache` for `index.html`)

---

## 15. Definition of Done

- [ ] All three views work against the running backend through the Vite proxy in development and through nginx in the containerized system.
- [ ] A contract test loads `../docs/openapi.json` and confirms the fields the UI depends on exist with the expected types.
- [ ] A full interview-booking conversation completes in the chat UI and the booking appears in the Bookings view.
- [ ] No emojis, placeholder text, or decorative copy anywhere in the codebase or UI.
- [ ] Light and dark themes both pass AA contrast and look equally finished.
- [ ] Fully keyboard operable; no console errors or warnings.
- [ ] `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build` all pass.
- [ ] Layout holds at 360px, 768px, 1280px, and 1920px widths.

---

## 16. Things to Avoid

- Gradients, glassmorphism, glows, heavy shadows, large illustrations, and animated backgrounds.
- More than one accent color; more than two font weights on a single screen.
- Toasts for things already visible in the UI; modal dialogs for non-blocking information.
- Spinners that block the entire page; use inline and skeleton states.
- Extra features beyond this spec (no auth, no settings, no document deletion, no streaming unless the backend adds it).
