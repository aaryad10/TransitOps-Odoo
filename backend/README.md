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

All routes under `/api/*` require `Authorization: Bearer <token>` except `POST /api/auth/login`.
Response shape is always `{ success, data }` or `{ success, error }`, matching the frozen
Section 2 contract exactly — Person B can build against this without changes.

See Section 2 of `Work_split.pdf` for the full endpoint list; all of it is implemented:
- `/api/auth/login`
- `/api/vehicles` (GET/POST/PATCH) — fleet_manager only for writes
- `/api/drivers` (GET/POST/PATCH) — fleet_manager/safety_officer for writes, includes computed `license_valid`
- `/api/trips` (create/dispatch/complete/cancel) — full validation chain from Step A4
- `/api/maintenance` (create/close) — auto flips vehicle to "In Shop"/"Available"
- `/api/fuel-logs`, `/api/expenses`
- `/api/dashboard/kpis`
- `/api/reports/fuel-efficiency`, `/operational-cost`, `/vehicle-roi`, `/export.csv`

## What's been tested (Step A4.6 + A7)

Ran the full Section 3 demo script end-to-end via curl, plus explicit judge-style
edge cases:
- Cargo weight over capacity → rejected
- Vehicle/driver not Available → rejected
- Suspended driver → rejected
- Expired license → rejected
- Non-fleet_manager creating a vehicle → 403
- Duplicate registration_number → 409
- Dispatch → vehicle & driver flip to "On Trip" (single DB transaction)
- Complete → both flip back to "Available", odometer updates
- Cancel (from Dispatched) → both flip back to "Available"
- Maintenance create → vehicle flips to "In Shop", excluded from `?status=Available`
- Maintenance close → vehicle flips back to "Available" (unless Retired)
- Reports (fuel efficiency, operational cost, ROI) compute correctly from seeded + demo data
- CSV export returns a valid downloadable CSV

Note on ROI: no `revenue` field exists yet, so revenue is computed as
`planned_distance × REVENUE_RATE_PER_KM` (constant = 50, in `routes/reports.js`).
Flag to Person B whether this should be shown/labeled as an estimate on the Reports UI.

## Notes for Person B (frontend)
- JWT payload is `{ id, role }` — decode client-side if you need the role for UI gating, or just store it from the login response's `user.role`.
- `GET /api/vehicles?status=Available` / `GET /api/drivers?status=Available` are what you want for the Trip creation dropdowns — already excludes In Shop/Retired vehicles and Suspended/On Trip drivers.
- Trip validation errors return `{ success:false, error: "<message>" }` with a 400/404/409 — surface `error` directly per Step B4.2.
