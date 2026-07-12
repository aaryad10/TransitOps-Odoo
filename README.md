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

## What changed in this revision

This zip fixes everything found during a full pass over the previous build —
every route was read, the app was installed and run end-to-end, and the
Section 3 example workflow plus edge cases were exercised live via curl
rather than just reviewed by eye. Full details are in `backend/README.md`
and `frontend/README.md`; summary:

1. **`frontend/.env` was missing entirely**, and wasn't documented anywhere.
   This made the app unusable out of the box — login failed for every set of
   credentials, real or mock, with a generic 404 error. Added `.env`,
   `.env.example`, and setup docs.
2. **Vehicles could never be Retired** — the PATCH route silently blocked
   `status` from being updated, and no other endpoint touched it. Added
   `POST /api/vehicles/:id/retire` and `/reactivate`, plus UI buttons.
3. **A vehicle On Trip could be sent to maintenance**, landing it in two
   contradictory states (On Trip + In Shop) at once. Maintenance creation
   now requires the vehicle be Available, both server-side and in the
   frontend's eligible-vehicle dropdown.
4. **Maintenance cost wasn't wired into the cost/ROI reports.** It required
   a separate, easy-to-forget manual expense entry. Added a `cost` column to
   `maintenance_logs`, captured on close, and reports now sum from it
   directly — this is what actually makes "automatically compute total
   operational cost" true.
5. **Two of three report charts silently rendered as empty bars** against
   the real backend, because of field-name mismatches between the backend
   and what the frontend/mock expected (`fuel_efficiency_km_per_liter` vs
   `efficiency_km_per_liter`, `roi` vs `roi_pct`). Backend field names now
   match.
6. **`/api/health` required auth**, which defeats the purpose of a health
   check. Now public.
7. Maintenance create/close is now RBAC-gated to `fleet_manager`, matching
   how vehicles/drivers are already gated and matching the doc's stated
   ownership ("Fleet Manager... tracks... maintenance").

All of the above were reproduced and re-verified live (not just read) before
and after the fix.
