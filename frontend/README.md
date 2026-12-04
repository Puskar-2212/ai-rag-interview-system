# Frontend

React 18 and TypeScript client for the Docs Assistant API. The client has Chat, Documents, and Bookings views and sends requests through a typed Zod-validated API layer.

## Local setup

Use Node.js 20.20 or later. Start the backend at http://localhost:8000, then run:

    npm ci
    npm run dev

Open the Vite URL, normally http://localhost:5173. The Vite server forwards /api and /health to http://localhost:8000, so browser requests stay same-origin and the API does not need CORS configuration.

VITE_API_BASE_URL defaults to an empty value. Set it only when requests should go to a different API origin. The frontend never reads or stores the OpenAI key.

## Commands

| Command | Purpose |
|---|---|
| npm run dev | Start Vite with the API proxy |
| npm run build | Typecheck and create the production bundle |
| npm run preview | Serve the production bundle locally |
| npm run lint | Run ESLint with strict typed rules |
| npm run typecheck | Run TypeScript without emitting files |
| npm test | Run Vitest, React Testing Library, MSW, and the OpenAPI contract checks |
| npm run format | Format frontend source with Prettier |

Tests use MSW handlers and do not call the backend or OpenAI. The OpenAPI contract test reads ../docs/openapi.json.

## Source map

    src/
      components/layout/   App shell, sidebar, page header, connection state, theme toggle
      components/ui/       Accessible shared controls and table primitives
      features/chat/       Conversation, messages, citations, booking status, composer
      features/documents/  Upload dialog, validation, chunk strategy, document table
      features/bookings/   Email filter, booking table, reference copy
      hooks/               Theme, debounce, and chat scrolling behavior
      lib/api/             Zod schemas and endpoint clients
      lib/                 Session storage, formatting, and class helpers
      styles/              CSS variables, global styles, reduced-motion rules
      test/                MSW server, component tests, and OpenAPI contract tests

## Design tokens

Tokens are defined in src/styles/tokens.css and mapped in tailwind.config.ts.

| Group | Values |
|---|---|
| Backgrounds | --bg, --bg-subtle, --bg-muted |
| Text | --text, --text-muted, --text-faint |
| Accent and status | --accent, --accent-hover, --accent-text, --danger, --success |
| Borders and focus | --border, --border-strong, --focus-ring |
| Spacing | 4, 8, 12, 16, 20, 24, 32, 48, 64 px |
| Radius | 6 px controls, 10 px cards, 999 px pills |
| Type scale | 12/16 caption, 13/20 small, 14/22 body, 16/24 large, 18/28 section, 22/30 page |
| Motion | 120 ms controls, 160 ms route changes, 180 ms reveals, 240 ms dialogs |

Light and dark palettes use the same semantic variables. The theme toggle stores a manual override in localStorage; otherwise the client follows the operating system preference. Reduced-motion preferences remove translate and wave effects.
