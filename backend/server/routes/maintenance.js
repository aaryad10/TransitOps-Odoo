const express = require('express');
const db = require('../db/db');
const { requireRole } = require('../middleware/auth');
const { ok, fail } = require('../utils/respond');

const router = express.Router();

// GET /api/maintenance?vehicle_id=&status=
router.get('/', (req, res) => {
  const { vehicle_id, status } = req.query;
  let sql = 'SELECT * FROM maintenance_logs WHERE 1=1';
  const params = [];
  if (vehicle_id) { sql += ' AND vehicle_id = ?'; params.push(vehicle_id); }
  if (status) { sql += ' AND status = ?'; params.push(status); }
  sql += ' ORDER BY id DESC';

  const rows = db.prepare(sql).all(...params);
  return ok(res, rows);
});

// POST /api/maintenance  { vehicle_id, description }  (fleet_manager only)
router.post('/', requireRole('fleet_manager'), (req, res) => {
  const { vehicle_id, description } = req.body || {};
  if (!vehicle_id) return fail(res, 'vehicle_id is required', 400);

  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(vehicle_id);
  if (!vehicle) return fail(res, 'Vehicle not found', 404);

  // A vehicle can only enter the shop from Available. This prevents a vehicle
  // that is currently On Trip (or already In Shop/Retired) from being pulled
  // into a maintenance log and landing in two conflicting states at once.
  if (vehicle.status !== 'Available') {
    return fail(res, `Vehicle must be Available to start maintenance (current status: ${vehicle.status})`, 400);
  }

  const txn = db.transaction(() => {
    const info = db.prepare(
      `INSERT INTO maintenance_logs (vehicle_id, description, status) VALUES (?, ?, 'Active')`
    ).run(vehicle_id, description || null);
    db.prepare("UPDATE vehicles SET status = 'In Shop' WHERE id = ?").run(vehicle_id);
    return info.lastInsertRowid;
  });
  const id = txn();

  const log = db.prepare('SELECT * FROM maintenance_logs WHERE id = ?').get(id);
  return ok(res, log, 201);
});

// POST /api/maintenance/:id/close  { cost }  (fleet_manager only)
router.post('/:id/close', requireRole('fleet_manager'), (req, res) => {
  const log = db.prepare('SELECT * FROM maintenance_logs WHERE id = ?').get(req.params.id);
  if (!log) return fail(res, 'Maintenance log not found', 404);
  if (log.status !== 'Active') return fail(res, 'Only Active maintenance logs can be closed', 400);

  const { cost } = req.body || {};
  const finalCost = cost != null ? Number(cost) : log.cost;
  if (Number.isNaN(finalCost) || finalCost < 0) {
    return fail(res, 'cost must be a non-negative number', 400);
  }

  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(log.vehicle_id);

  const txn = db.transaction(() => {
    db.prepare("UPDATE maintenance_logs SET status = 'Closed', cost = ?, closed_at = datetime('now') WHERE id = ?")
      .run(finalCost, log.id);
    // Restore to Available unless the vehicle was manually set to Retired
    if (vehicle.status !== 'Retired') {
      db.prepare("UPDATE vehicles SET status = 'Available' WHERE id = ?").run(log.vehicle_id);
    }
  });
  txn();

  const updated = db.prepare('SELECT * FROM maintenance_logs WHERE id = ?').get(log.id);
  return ok(res, updated);
});

module.exports = router;
