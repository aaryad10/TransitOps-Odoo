const express = require('express');
const db = require('../db/db');
const { requireRole } = require('../middleware/auth');
const { ok, fail } = require('../utils/respond');

const router = express.Router();

function withComputed(driver) {
  if (!driver) return driver;
  const today = new Date().toISOString().slice(0, 10);
  return {
    ...driver,
    license_valid: driver.license_expiry_date ? driver.license_expiry_date >= today : false,
  };
}

// GET /api/drivers?status=
router.get('/', (req, res) => {
  const { status } = req.query;
  let sql = 'SELECT * FROM drivers WHERE 1=1';
  const params = [];
  if (status) { sql += ' AND status = ?'; params.push(status); }
  sql += ' ORDER BY id DESC';

  const rows = db.prepare(sql).all(...params).map(withComputed);
  return ok(res, rows);
});

// POST /api/drivers  (fleet_manager, safety_officer)
router.post('/', requireRole('fleet_manager', 'safety_officer'), (req, res) => {
  const { name, license_number, license_category, license_expiry_date, contact_number, safety_score } = req.body || {};
  if (!name) return fail(res, 'name is required', 400);

  const stmt = db.prepare(`
    INSERT INTO drivers
      (name, license_number, license_category, license_expiry_date, contact_number, safety_score, status)
    VALUES (?, ?, ?, ?, ?, ?, 'Available')
  `);
  const info = stmt.run(
    name,
    license_number || null,
    license_category || null,
    license_expiry_date || null,
    contact_number || null,
    safety_score ?? 100
  );

  const driver = db.prepare('SELECT * FROM drivers WHERE id = ?').get(info.lastInsertRowid);
  return ok(res, withComputed(driver), 201);
});

// PATCH /api/drivers/:id  (fleet_manager, safety_officer)
router.patch('/:id', requireRole('fleet_manager', 'safety_officer'), (req, res) => {
  const driver = db.prepare('SELECT * FROM drivers WHERE id = ?').get(req.params.id);
  if (!driver) return fail(res, 'Driver not found', 404);

  const allowed = ['name', 'license_number', 'license_category', 'license_expiry_date', 'contact_number', 'safety_score', 'status'];
  const updates = req.body || {};
  const fields = Object.keys(updates).filter(k => allowed.includes(k));
  if (fields.length === 0) return fail(res, 'No valid fields to update', 400);

  const setClause = fields.map(f => `${f} = ?`).join(', ');
  const values = fields.map(f => updates[f]);
  db.prepare(`UPDATE drivers SET ${setClause} WHERE id = ?`).run(...values, req.params.id);

  const updated = db.prepare('SELECT * FROM drivers WHERE id = ?').get(req.params.id);
  return ok(res, withComputed(updated));
});

module.exports = router;
