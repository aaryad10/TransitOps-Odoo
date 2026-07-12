const express = require('express');
const db = require('../db/db');
const { ok, fail } = require('../utils/respond');

const router = express.Router();

// Placeholder revenue rate since no revenue field exists yet.
// TODO confirm with Person B (frontend) whether this constant should surface on the UI.
const REVENUE_RATE_PER_KM = 50;

function getVehicles(vehicle_id) {
  if (vehicle_id) {
    const v = db.prepare('SELECT * FROM vehicles WHERE id = ?').get(vehicle_id);
    return v ? [v] : [];
  }
  return db.prepare('SELECT * FROM vehicles').all();
}

// GET /api/reports/fuel-efficiency?vehicle_id=
router.get('/fuel-efficiency', (req, res) => {
  const { vehicle_id } = req.query;
  const vehicles = getVehicles(vehicle_id);

  const data = vehicles.map(v => {
    const row = db.prepare(`
      SELECT
        COALESCE(SUM(planned_distance), 0) AS total_distance,
        COALESCE(SUM(fuel_consumed), 0) AS total_fuel
      FROM trips
      WHERE vehicle_id = ? AND status = 'Completed'
    `).get(v.id);

    const efficiency = row.total_fuel > 0
      ? Number((row.total_distance / row.total_fuel).toFixed(2))
      : null;

    return {
      vehicle_id: v.id,
      registration_number: v.registration_number,
      total_distance: row.total_distance,
      total_fuel: row.total_fuel,
      fuel_efficiency_km_per_liter: efficiency,
    };
  });

  return ok(res, data);
});

// GET /api/reports/operational-cost?vehicle_id=
router.get('/operational-cost', (req, res) => {
  const { vehicle_id } = req.query;
  const vehicles = getVehicles(vehicle_id);

  const data = vehicles.map(v => {
    const fuelCost = db.prepare(
      'SELECT COALESCE(SUM(cost), 0) AS c FROM fuel_logs WHERE vehicle_id = ?'
    ).get(v.id).c;

    const maintenanceExpense = db.prepare(
      "SELECT COALESCE(SUM(amount), 0) AS c FROM expenses WHERE vehicle_id = ? AND type = 'maintenance'"
    ).get(v.id).c;

    return {
      vehicle_id: v.id,
      registration_number: v.registration_number,
      fuel_cost: fuelCost,
      maintenance_cost: maintenanceExpense,
      total_cost: fuelCost + maintenanceExpense,
    };
  });

  return ok(res, data);
});

// GET /api/reports/vehicle-roi?vehicle_id=
router.get('/vehicle-roi', (req, res) => {
  const { vehicle_id } = req.query;
  const vehicles = getVehicles(vehicle_id);

  const data = vehicles.map(v => {
    const fuelCost = db.prepare(
      'SELECT COALESCE(SUM(cost), 0) AS c FROM fuel_logs WHERE vehicle_id = ?'
    ).get(v.id).c;

    const maintenanceCost = db.prepare(
      "SELECT COALESCE(SUM(amount), 0) AS c FROM expenses WHERE vehicle_id = ? AND type = 'maintenance'"
    ).get(v.id).c;

    const totalDistance = db.prepare(
      "SELECT COALESCE(SUM(planned_distance), 0) AS c FROM trips WHERE vehicle_id = ? AND status = 'Completed'"
    ).get(v.id).c;

    const revenue = totalDistance * REVENUE_RATE_PER_KM;
    const roi = v.acquisition_cost > 0
      ? Number(((revenue - (maintenanceCost + fuelCost)) / v.acquisition_cost).toFixed(4))
      : null;

    return {
      vehicle_id: v.id,
      registration_number: v.registration_number,
      revenue,
      maintenance_cost: maintenanceCost,
      fuel_cost: fuelCost,
      acquisition_cost: v.acquisition_cost,
      roi,
    };
  });

  return ok(res, data);
});

function toCsv(rows) {
  if (rows.length === 0) return '';
  const headers = Object.keys(rows[0]);
  const lines = [headers.join(',')];
  for (const row of rows) {
    lines.push(headers.map(h => JSON.stringify(row[h] ?? '')).join(','));
  }
  return lines.join('\n');
}

// GET /api/reports/export.csv?report_type=fuel-efficiency|operational-cost|vehicle-roi
router.get('/export.csv', (req, res) => {
  const { report_type } = req.query;
  const validTypes = ['fuel-efficiency', 'operational-cost', 'vehicle-roi'];
  if (!validTypes.includes(report_type)) {
    return fail(res, `report_type must be one of ${validTypes.join(', ')}`, 400);
  }

  const vehicles = getVehicles();
  let rows = [];

  if (report_type === 'fuel-efficiency') {
    rows = vehicles.map(v => {
      const r = db.prepare(`
        SELECT COALESCE(SUM(planned_distance),0) AS d, COALESCE(SUM(fuel_consumed),0) AS f
        FROM trips WHERE vehicle_id = ? AND status = 'Completed'
      `).get(v.id);
      return {
        vehicle_id: v.id,
        registration_number: v.registration_number,
        total_distance: r.d,
        total_fuel: r.f,
        fuel_efficiency_km_per_liter: r.f > 0 ? (r.d / r.f).toFixed(2) : '',
      };
    });
  } else if (report_type === 'operational-cost') {
    rows = vehicles.map(v => {
      const fuelCost = db.prepare('SELECT COALESCE(SUM(cost),0) AS c FROM fuel_logs WHERE vehicle_id = ?').get(v.id).c;
      const maintCost = db.prepare("SELECT COALESCE(SUM(amount),0) AS c FROM expenses WHERE vehicle_id = ? AND type = 'maintenance'").get(v.id).c;
      return {
        vehicle_id: v.id,
        registration_number: v.registration_number,
        fuel_cost: fuelCost,
        maintenance_cost: maintCost,
        total_cost: fuelCost + maintCost,
      };
    });
  } else if (report_type === 'vehicle-roi') {
    rows = vehicles.map(v => {
      const fuelCost = db.prepare('SELECT COALESCE(SUM(cost),0) AS c FROM fuel_logs WHERE vehicle_id = ?').get(v.id).c;
      const maintCost = db.prepare("SELECT COALESCE(SUM(amount),0) AS c FROM expenses WHERE vehicle_id = ? AND type = 'maintenance'").get(v.id).c;
      const dist = db.prepare("SELECT COALESCE(SUM(planned_distance),0) AS c FROM trips WHERE vehicle_id = ? AND status = 'Completed'").get(v.id).c;
      const revenue = dist * REVENUE_RATE_PER_KM;
      return {
        vehicle_id: v.id,
        registration_number: v.registration_number,
        revenue,
        maintenance_cost: maintCost,
        fuel_cost: fuelCost,
        acquisition_cost: v.acquisition_cost,
        roi: v.acquisition_cost > 0 ? ((revenue - (maintCost + fuelCost)) / v.acquisition_cost).toFixed(4) : '',
      };
    });
  }

  const csv = toCsv(rows);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${report_type}.csv"`);
  return res.status(200).send(csv);
});

module.exports = router;
