const express = require('express');
const db = require('../db/db');
const { ok, fail } = require('../utils/respond');

const router = express.Router();

// GET /api/trips?status=
router.get('/', (req, res) => {
  const { status } = req.query;
  let sql = 'SELECT * FROM trips WHERE 1=1';
  const params = [];
  if (status) { sql += ' AND status = ?'; params.push(status); }
  sql += ' ORDER BY id DESC';

  const rows = db.prepare(sql).all(...params);
  return ok(res, rows);
});

// POST /api/trips  { source, destination, vehicle_id, driver_id, cargo_weight, planned_distance }
router.post('/', (req, res) => {
  const { source, destination, vehicle_id, driver_id, cargo_weight, planned_distance } = req.body || {};

  if (!source || !destination || !vehicle_id || !driver_id || cargo_weight == null) {
    return fail(res, 'source, destination, vehicle_id, driver_id, cargo_weight are required', 400);
  }

  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(vehicle_id);
  if (!vehicle) return fail(res, 'Vehicle not found', 404);

  const driver = db.prepare('SELECT * FROM drivers WHERE id = ?').get(driver_id);
  if (!driver) return fail(res, 'Driver not found', 404);

  if (cargo_weight > vehicle.max_load_capacity) {
    return fail(res, 'Cargo weight exceeds vehicle capacity', 400);
  }
  if (vehicle.status !== 'Available') {
    return fail(res, 'Vehicle is not Available', 400);
  }
  if (driver.status === 'Suspended') {
    return fail(res, 'Driver is Suspended', 400);
  }
  if (driver.status !== 'Available') {
    return fail(res, 'Driver is not Available', 400);
  }
  const today = new Date().toISOString().slice(0, 10);
  if (driver.license_expiry_date && driver.license_expiry_date < today) {
    return fail(res, 'Driver license expired', 400);
  }

  const stmt = db.prepare(`
    INSERT INTO trips (source, destination, vehicle_id, driver_id, cargo_weight, planned_distance, status)
    VALUES (?, ?, ?, ?, ?, ?, 'Draft')
  `);
  const info = stmt.run(source, destination, vehicle_id, driver_id, cargo_weight, planned_distance ?? null);

  const trip = db.prepare('SELECT * FROM trips WHERE id = ?').get(info.lastInsertRowid);
  return ok(res, trip, 201);
});

// POST /api/trips/:id/dispatch
router.post('/:id/dispatch', (req, res) => {
  const trip = db.prepare('SELECT * FROM trips WHERE id = ?').get(req.params.id);
  if (!trip) return fail(res, 'Trip not found', 404);
  if (trip.status !== 'Draft') return fail(res, 'Only Draft trips can be dispatched', 400);

  const vehicle = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(trip.vehicle_id);
  const driver = db.prepare('SELECT * FROM drivers WHERE id = ?').get(trip.driver_id);

  // Re-validate: race condition guard
  if (vehicle.status !== 'Available') return fail(res, 'Vehicle is no longer Available', 409);
  if (driver.status !== 'Available') return fail(res, 'Driver is no longer Available', 409);

  const dispatchTxn = db.transaction(() => {
    db.prepare("UPDATE trips SET status = 'Dispatched' WHERE id = ?").run(trip.id);
    db.prepare("UPDATE vehicles SET status = 'On Trip' WHERE id = ?").run(trip.vehicle_id);
    db.prepare("UPDATE drivers SET status = 'On Trip' WHERE id = ?").run(trip.driver_id);
  });
  dispatchTxn();

  const updated = db.prepare('SELECT * FROM trips WHERE id = ?').get(trip.id);
  return ok(res, updated);
});

// POST /api/trips/:id/complete  { final_odometer, fuel_consumed }
router.post('/:id/complete', (req, res) => {
  const trip = db.prepare('SELECT * FROM trips WHERE id = ?').get(req.params.id);
  if (!trip) return fail(res, 'Trip not found', 404);
  if (trip.status !== 'Dispatched') return fail(res, 'Only Dispatched trips can be completed', 400);

  const { final_odometer, fuel_consumed } = req.body || {};
  if (final_odometer == null || fuel_consumed == null) {
    return fail(res, 'final_odometer and fuel_consumed are required', 400);
  }

  const completeTxn = db.transaction(() => {
    db.prepare("UPDATE trips SET status = 'Completed', final_odometer = ?, fuel_consumed = ? WHERE id = ?")
      .run(final_odometer, fuel_consumed, trip.id);
    db.prepare("UPDATE vehicles SET status = 'Available', odometer = ? WHERE id = ?")
      .run(final_odometer, trip.vehicle_id);
    db.prepare("UPDATE drivers SET status = 'Available' WHERE id = ?").run(trip.driver_id);
  });
  completeTxn();

  const updated = db.prepare('SELECT * FROM trips WHERE id = ?').get(trip.id);
  return ok(res, updated);
});

// POST /api/trips/:id/cancel
router.post('/:id/cancel', (req, res) => {
  const trip = db.prepare('SELECT * FROM trips WHERE id = ?').get(req.params.id);
  if (!trip) return fail(res, 'Trip not found', 404);
  if (trip.status !== 'Dispatched') return fail(res, 'Only Dispatched trips can be cancelled', 400);

  const cancelTxn = db.transaction(() => {
    db.prepare("UPDATE trips SET status = 'Cancelled' WHERE id = ?").run(trip.id);
    db.prepare("UPDATE vehicles SET status = 'Available' WHERE id = ?").run(trip.vehicle_id);
    db.prepare("UPDATE drivers SET status = 'Available' WHERE id = ?").run(trip.driver_id);
  });
  cancelTxn();

  const updated = db.prepare('SELECT * FROM trips WHERE id = ?').get(trip.id);
  return ok(res, updated);
});

module.exports = router;
