# TransitOps Backend (Person A)

Node.js + Express + better-sqlite3, implementing Steps A1–A7 of the Work Split plan.

## Setup

```bash
cd server
npm install
npm run migrate   # creates transitops.db + tables
npm run seed       # seeds 1 user per role, 2 vehicles, 2 drivers
npm run dev         # starts on http://localhost:4000
```

## Seeded logins (password for all: `password123`)

| Role | Email |
|---|---|
| fleet_manager | fleetmanager@transitops.dev |
| driver | driver@transitops.dev |
| safety_officer | safety@transitops.dev |
| financial_analyst | finance@transitops.dev |

## Seeded data
- Vehicles: `Van-05` (500kg cap), `Truck-11` (5000kg cap)
- Drivers: `Alex`, `Priya` (both valid licenses)

## Endpoints

All routes under `/api/*` require `Authorization: Bearer <token>` except
`POST /api/auth/login` and `GET /api/health`.
Response shape is always `{ success, data }` or `{ success, error }`.

- `/api/auth/login`
- `/api/health` — public, no auth required
- `/api/vehicles` (GET/POST/PATCH) — fleet_manager only for writes
  - `POST /api/vehicles/:id/retire` — fleet_manager only. Blocked if the vehicle is On Trip or already Retired.
  - `POST /api/vehicles/:id/reactivate` — fleet_manager only. Only works on a Retired vehicle.
- `/api/drivers` (GET/POST/PATCH) — fleet_manager/safety_officer for writes, includes computed `license_valid`
- `/api/trips` (create/dispatch/complete/cancel) — full validation chain (capacity, availability, suspension, license expiry, race-condition re-check on dispatch)
- `/api/maintenance` (create/close) — fleet_manager only.
  - Create only succeeds if the vehicle is currently **Available** (prevents an On Trip vehicle from being pulled into the shop mid-trip). Flips vehicle to "In Shop".
  - Close accepts an optional `{ cost }` body, stored on the maintenance log, and flips the vehicle back to "Available" (unless Retired).
- `/api/fuel-logs`, `/api/expenses`
- `/api/dashboard/kpis`
- `/api/reports/fuel-efficiency`, `/operational-cost`, `/vehicle-roi`, `/export.csv`

## Fixes applied in this revision

- **`/api/health` is now public** — it used to sit behind the auth middleware, which defeats the point of a health check.
- **Vehicles can now actually be Retired/Reactivated.** The old PATCH route explicitly blocked `status` from ever being changed, so "Retired" (a status listed in the spec) was unreachable through the API.
- **Maintenance can no longer be created for a vehicle that's On Trip.** Previously this silently forced the vehicle to "In Shop" while it was still mid-trip, leaving the vehicle in two contradictory states at once. Now blocked with a clear 400.
- **Maintenance cost is now tracked on the maintenance log itself** (`maintenance_logs.cost`, set on close) instead of requiring a separate, easy-to-forget manual entry in the `expenses` table. `operational-cost` and `vehicle-roi` reports now sum from `maintenance_logs` directly, so "Automatically compute total operational cost (Fuel + Maintenance)" actually happens automatically.
- **Report field names now match what the frontend charts read.** `fuel-efficiency` used to return `fuel_efficiency_km_per_liter`; the frontend chart looked for `efficiency_km_per_liter`. `vehicle-roi` used to return `roi`; the frontend looked for `roi_pct`. Both charts silently rendered empty/zero bars against the real backend before this fix — renamed fields to match (and `roi_pct` is now an actual percentage, matching the mock's convention).
- `db/migrate.js` now patches `maintenance_logs.cost` onto an existing database via `ALTER TABLE` if it's missing, so re-running migrate on an older db doesn't require a manual drop.

Note on ROI: no `revenue` field exists in the schema, so revenue is computed as
`planned_distance × REVENUE_RATE_PER_KM` (constant = 50, in `routes/reports.js`) —
this is a placeholder estimate, not a real revenue figure.

## Notes for the frontend
- JWT payload is `{ id, role }` — decode client-side if you need the role for UI gating, or just store it from the login response's `user.role`.
- `GET /api/vehicles?status=Available` / `GET /api/drivers?status=Available` are what you want for the Trip creation dropdowns — already excludes In Shop/Retired vehicles and Suspended/On Trip drivers.
- Trip validation errors return `{ success:false, error: "<message>" }` with a 400/404/409 — surface `error` directly.
