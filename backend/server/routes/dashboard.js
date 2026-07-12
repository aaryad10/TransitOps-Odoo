const express = require('express');
const db = require('../db/db');
const { ok } = require('../utils/respond');

const router = express.Router();

// GET /api/dashboard/kpis?type=&status=&region=
router.get('/kpis', (req, res) => {
  const { type, status, region } = req.query;

  let vehicleFilter = 'WHERE 1=1';
  const vParams = [];
  if (type) { vehicleFilter += ' AND type = ?'; vParams.push(type); }
  if (status) { vehicleFilter += ' AND status = ?'; vParams.push(status); }
  if (region) { vehicleFilter += ' AND region = ?'; vParams.push(region); }

  const vehicles = db.prepare(`SELECT * FROM vehicles ${vehicleFilter}`).all(...vParams);

  const active_vehicles = vehicles.filter(v => v.status === 'On Trip').length;
  const available_vehicles = vehicles.filter(v => v.status === 'Available').length;
  const in_maintenance = vehicles.filter(v => v.status === 'In Shop').length;
  const nonRetiredCount = vehicles.filter(v => v.status !== 'Retired').length;
  const fleet_utilization_pct = nonRetiredCount > 0
    ? Number(((active_vehicles / nonRetiredCount) * 100).toFixed(1))
    : 0;

  const active_trips = db.prepare("SELECT COUNT(*) AS c FROM trips WHERE status = 'Dispatched'").get().c;
  const pending_trips = db.prepare("SELECT COUNT(*) AS c FROM trips WHERE status = 'Draft'").get().c;
  const drivers_on_duty = db.prepare("SELECT COUNT(*) AS c FROM drivers WHERE status = 'On Trip'").get().c;

  return ok(res, {
    active_vehicles,
    available_vehicles,
    in_maintenance,
    active_trips,
    pending_trips,
    drivers_on_duty,
    fleet_utilization_pct,
  });
});

module.exports = router;
