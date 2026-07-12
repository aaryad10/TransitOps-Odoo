const express = require('express');
const db = require('../db/db');
const { requireRole } = require('../middleware/auth');
const { ok, fail } = require('../utils/respond');

const router = express.Router();

// GET /api/vehicles?type=&status=&region=
router.get('/', (req, res) => {
  const { type, status, region } = req.query;
  let sql = 'SELECT * FROM vehicles WHERE 1=1';
  const params = [];

  if (type) { sql += ' AND type = ?'; params.push(type); }
  if (status) { sql += ' AND status = ?'; params.push(status); }
  if (region) { sql += ' AND region = ?'; params.push(region); }
  sql += ' ORDER BY id DESC';

  const rows = db.prepare(sql).all(...params);
  return ok(res, rows);
});

// POST /api/vehicles  (fleet_manager only)
router.post('/', requireRole('fleet_manager'), (req, res) => {
  const {
    registration_number, name_model, type,
    max_load_capacity, odometer, acquisition_cost, region,
  } = req.body || {};

  if (!registration_number) {
    return fail(res, 'registration_number is required', 400);
  }

  const existing = db.prepare('SELECT id FROM vehicles WHERE registration_number = ?')
    .get(registration_number);
  if (existing) {
    return fail(res, 'registration_number already exists', 409);
  }

  const stmt = db.prepare(`
    INSERT INTO vehicles
      (registration_number, name_model, type, max_load_capacity, odometer, acquisition_cost, status, region)
    VALUES (?, ?, ?, ?, ?, ?, 'Available', ?)
  `);
  const info = stmt.run(
    registration_number,
    name_model || null,
    type || null,
    max_load_capacity ?? null,
    odometer ?? 0,
    acquisition_cost ?? null,
    region || null
  );

  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(info.lastInsertRowid);
  return ok(res, vehicle, 201);
});

// System-managed fields that cannot be changed directly via PATCH
const SYSTEM_MANAGED = new Set(['status']);

// PATCH /api/vehicles/:id  (fleet_manager only)
router.patch('/:id', requireRole('fleet_manager'), (req, res) => {
  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(req.params.id);
  if (!vehicle) return fail(res, 'Vehicle not found', 404);

  const updates = { ...req.body };
  for (const key of Object.keys(updates)) {
    if (SYSTEM_MANAGED.has(key)) delete updates[key];
  }

  if (updates.registration_number && updates.registration_number !== vehicle.registration_number) {
    const dup = db.prepare('SELECT id FROM vehicles WHERE registration_number = ? AND id != ?')
      .get(updates.registration_number, req.params.id);
    if (dup) return fail(res, 'registration_number already exists', 409);
  }

  const allowed = ['registration_number', 'name_model', 'type', 'max_load_capacity', 'odometer', 'acquisition_cost', 'region'];
  const fields = Object.keys(updates).filter(k => allowed.includes(k));
  if (fields.length === 0) return fail(res, 'No valid fields to update', 400);

  const setClause = fields.map(f => `${f} = ?`).join(', ');
  const values = fields.map(f => updates[f]);
  db.prepare(`UPDATE vehicles SET ${setClause} WHERE id = ?`).run(...values, req.params.id);

  const updated = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(req.params.id);
  return ok(res, updated);
});

// POST /api/vehicles/:id/retire  (fleet_manager only)
// Explicit lifecycle action instead of a raw status PATCH, so a vehicle
// can never be retired mid-trip by accident.
router.post('/:id/retire', requireRole('fleet_manager'), (req, res) => {
  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(req.params.id);
  if (!vehicle) return fail(res, 'Vehicle not found', 404);
  if (vehicle.status === 'Retired') return fail(res, 'Vehicle is already Retired', 400);
  if (vehicle.status === 'On Trip') return fail(res, 'Cannot retire a vehicle that is On Trip', 400);

  db.prepare("UPDATE vehicles SET status = 'Retired' WHERE id = ?").run(vehicle.id);
  const updated = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(vehicle.id);
  return ok(res, updated);
});

// POST /api/vehicles/:id/reactivate  (fleet_manager only)
router.post('/:id/reactivate', requireRole('fleet_manager'), (req, res) => {
  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(req.params.id);
  if (!vehicle) return fail(res, 'Vehicle not found', 404);
  if (vehicle.status !== 'Retired') return fail(res, 'Only Retired vehicles can be reactivated', 400);

  db.prepare("UPDATE vehicles SET status = 'Available' WHERE id = ?").run(vehicle.id);
  const updated = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(vehicle.id);
  return ok(res, updated);
});

module.exports = router;
