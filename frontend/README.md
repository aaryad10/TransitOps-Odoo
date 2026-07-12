# TransitOps Frontend

React + TypeScript + Vite.

## Setup

```bash
cd frontend
npm install
cp .env.example .env   # already present in this zip, but recreate if it's ever deleted
npm run dev             # starts on http://localhost:5173
```

**`.env` is required.** It must point at the backend:

```
VITE_API_URL=http://localhost:4000/api
```

Without this file, `VITE_API_URL` is `undefined`, requests resolve to the
Vite dev server's own origin, get a 404, and login fails with a generic
"Request failed with status code 404" — even for the offline demo
credentials below. This is the #1 cause of "nothing works" when running
the app fresh. Make sure the backend (`../backend/server`) is migrated,
seeded, and running on port 4000 before starting the frontend.

## Offline / no-backend mode

If the backend genuinely isn't reachable (connection refused / timeout —
not a 404), the app automatically falls back to an in-memory mock backend
so the UI can still be demoed. A yellow banner appears at the top when this
happens. Sign in with:

```
login@gmail.com / login12345
```

Note this is a **different** account from the seeded real-backend logins
(`fleetmanager@transitops.dev` / `password123`, etc.) — mock data is
intentionally separate so it's obvious you're not looking at real data.
Nothing entered in mock mode is persisted to the real server.

## Login (real backend)

| Role | Email | Password |
|---|---|---|
| fleet_manager | fleetmanager@transitops.dev | password123 |
| driver | driver@transitops.dev | password123 |
| safety_officer | safety@transitops.dev | password123 |
| financial_analyst | finance@transitops.dev | password123 |

## Build

```bash
npm run build   # tsc -b && vite build, output in dist/
```
