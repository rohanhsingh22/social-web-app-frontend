# Frontend codebase guide

The frontend is a React 19 single-page application built with Vite and TypeScript. React Router handles navigation; Redux Toolkit and RTK Query manage UI and server state. Socket.IO provides realtime updates, LiveKit powers Home voice, and React Three Fiber renders 3D character and Home scenes.

## Structure

- `src/main.tsx` mounts routing, providers and Home overlays. `src/router.tsx` defines routes, with page wrappers in `src/pages/`.
- `src/features/` contains feature UI and behavior for chat, authentication, Home, profiles, thoughts, connections, notifications and other product areas.
- `src/rtk/` defines API endpoints and caching. `src/rtk/base-api.ts` supplies cookie credentials, account headers, bearer tokens and refresh handling.
- `src/store/` configures the Redux store and UI state. `src/lib/` contains configuration, authentication, realtime helpers and response normalization.
- `src/components/` contains shared UI, layout and providers; `src/index.css` and feature styles define the visual system.
- `public/` holds served assets and third-party licenses. `assets/` contains asset licenses. `docs/` and `doc/` include historical design and product material.

## Workflows

OAuth redirects back to the callback page. The access token stays in memory, while refresh credentials use HTTP-only backend cookies. Browser-account selection is stored per tab; refresh operations are coordinated across tabs where Web Locks are supported. RTK Query retries unauthorized requests after refresh. Socket clients authenticate with access tokens and reconnect through the shared realtime helpers.

API server state should live in RTK Query, and response normalization in `src/lib/normalizers.ts`. Preserve feature authorization, private data handling, loading/error/empty states and accessible controls when changing screens. The backend remains authoritative for permissions and persistence.

## Setup and checks

Use Node.js 22.22 or newer and npm (the installed LiveKit dependency requires at least 22.22). Copy `.env.example` to `.env.local`, run `npm ci`, then `npm run dev`. The frontend defaults to `http://localhost:5173`; the API and realtime defaults are ports 3000 and 3001. Configure the backend's `FRONTEND_BASE_URL` and `CORS_ORIGINS` for the frontend origin. OAuth and Home voice require corresponding backend provider configuration.

Use `npm run lint`, `npm test`, and `npm run build`. Tests use Vitest with a Node environment; they do not establish browser-level coverage. `npm run build` typechecks and writes `dist/`. A production static host needs an `index.html` fallback for client-side routes.

## Review limitations

The existing test suite primarily checks pure logic and API transformations. Full browser flows, responsive/accessibility checks, real OAuth, realtime reconnects and LiveKit integration still need validation in an integrated staging environment. Check production bundle sizes and scene performance on target devices before making capacity claims.

The December 2026 build warned about a roughly 17 MB minified lazy chunk and browser externalization of Node `stream` through `sax`; investigate the geographic dataset and verify its browser behavior before optimizing or replacing it. ESLint reports five existing Fast Refresh warnings. The environment used for this review ran Node 22.17 despite the LiveKit transitive dependency's newer engine requirement; repeat checks on a supported Node version.
