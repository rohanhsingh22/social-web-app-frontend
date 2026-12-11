# HiRotoli frontend

React and Vite frontend for HiRotoli. See [the codebase guide](docs/FRONTEND_CODEBASE.md) for architecture, workflows, setup, and review limitations. Older documents in `doc/` and `docs/` may describe earlier plans.

## Getting Started

```bash
npm ci
npm run dev
```

Create `.env.local` from `.env.example` before connecting to the backend.
The development server defaults to port 5173; the API defaults to 3000 and realtime to 3001. Add the frontend origin to the backend `CORS_ORIGINS` and set its `FRONTEND_BASE_URL` accordingly.

Run `npm run lint`, `npm test`, and `npm run build` to check changes. The production build is emitted to `dist/`; serve it with an SPA fallback for client-side routes.

## Geographic data

Profile location options contain information from the [Countries States Cities Database](https://github.com/dr5hn/countries-states-cities-database), available under the [Open Database License (ODbL) v1.0](https://opendatacommons.org/licenses/odbl/1-0/), via [Country State City](https://github.com/tansuasici/CountryStateCity/blob/main/DATA_LICENSE.md).
