const express = require('express');
const db = require('../db/db');
const { ok, fail } = require('../utils/respond');

const router = express.Router();

// GET /api/expenses?vehicle_id=
router.get('/', (req, res) => {
  const { vehicle_id } = req.query;
  let sql = 'SELECT * FROM expenses WHERE 1=1';
  const params = [];
  if (vehicle_id) { sql += ' AND vehicle_id = ?'; params.push(vehicle_id); }
  sql += ' ORDER BY id DESC';

  const rows = db.prepare(sql).all(...params);
  return ok(res, rows);
});

// POST /api/expenses  { vehicle_id, type, amount, date }
router.post('/', (req, res) => {
  const { vehicle_id, type, amount, date } = req.body || {};
  if (!vehicle_id || !type || amount == null || !date) {
    return fail(res, 'vehicle_id, type, amount, date are required', 400);
  }
  const vehicle = db.prepare('SELECT id FROM vehicles WHERE id = ?').get(vehicle_id);
  if (!vehicle) return fail(res, 'Vehicle not found', 404);

  const info = db.prepare(
    'INSERT INTO expenses (vehicle_id, type, amount, date) VALUES (?, ?, ?, ?)'
  ).run(vehicle_id, type, amount, date);

  const expense = db.prepare('SELECT * FROM expenses WHERE id = ?').get(info.lastInsertRowid);
  return ok(res, expense, 201);
});

module.exports = router;
