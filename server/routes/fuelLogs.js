const express = require('express');
const db = require('../db/db');
const { ok, fail } = require('../utils/respond');

const router = express.Router();

// GET /api/fuel-logs?vehicle_id=
router.get('/', (req, res) => {
  const { vehicle_id } = req.query;
  let sql = 'SELECT * FROM fuel_logs WHERE 1=1';
  const params = [];
  if (vehicle_id) { sql += ' AND vehicle_id = ?'; params.push(vehicle_id); }
  sql += ' ORDER BY id DESC';

  const rows = db.prepare(sql).all(...params);
  return ok(res, rows);
});

// POST /api/fuel-logs  { vehicle_id, liters, cost, date }
router.post('/', (req, res) => {
  const { vehicle_id, liters, cost, date } = req.body || {};
  if (!vehicle_id || liters == null || cost == null || !date) {
    return fail(res, 'vehicle_id, liters, cost, date are required', 400);
  }
  const vehicle = db.prepare('SELECT id FROM vehicles WHERE id = ?').get(vehicle_id);
  if (!vehicle) return fail(res, 'Vehicle not found', 404);

  const info = db.prepare(
    'INSERT INTO fuel_logs (vehicle_id, liters, cost, date) VALUES (?, ?, ?, ?)'
  ).run(vehicle_id, liters, cost, date);

  const log = db.prepare('SELECT * FROM fuel_logs WHERE id = ?').get(info.lastInsertRowid);
  return ok(res, log, 201);
});

module.exports = router;
