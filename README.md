# TransitOps

Smart Transport Operations Platform. Node/Express + better-sqlite3 backend,
React/Vite/TypeScript frontend.

## Quick start

**1. Backend** (terminal 1)
```bash
cd backend/server
npm install
npm run migrate
npm run seed
npm run dev        # http://localhost:4000
```

**2. Frontend** (terminal 2)
```bash
cd frontend
npm install
npm run dev         # http://localhost:5173, requires .env — see frontend/README.md
```

Open http://localhost:5173 and log in with `fleetmanager@transitops.dev` /
`password123` (see `frontend/README.md` for all seeded logins).

read) before
and after the fix.
