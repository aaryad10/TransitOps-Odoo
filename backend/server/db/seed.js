const bcrypt = require('bcryptjs');
const db = require('./db');

const SEED_PASSWORD = 'password123';

function seedUsers() {
  const insert = db.prepare(
    `INSERT OR IGNORE INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)`
  );
  const hash = bcrypt.hashSync(SEED_PASSWORD, 10);
  const users = [
    ['Fleet Manager Admin', 'fleetmanager@transitops.dev', hash, 'fleet_manager'],
    ['Demo Driver', 'driver@transitops.dev', hash, 'driver'],
    ['Safety Officer Sam', 'safety@transitops.dev', hash, 'safety_officer'],
    ['Financial Analyst Fin', 'finance@transitops.dev', hash, 'financial_analyst'],
  ];
  for (const u of users) insert.run(...u);
}

function seedVehicles() {
  const insert = db.prepare(`
    INSERT OR IGNORE INTO vehicles
      (registration_number, name_model, type, max_load_capacity, odometer, acquisition_cost, status, region)
    VALUES (?, ?, ?, ?, ?, ?, 'Available', ?)
  `);
  insert.run('Van-05', 'Tata Ace', 'Van', 500, 12000, 800000, 'West');
  insert.run('Truck-11', 'Ashok Leyland 1616', 'Truck', 5000, 45000, 3200000, 'North');
}

function seedDrivers() {
  const insert = db.prepare(`
    INSERT OR IGNORE INTO drivers
      (name, license_number, license_category, license_expiry_date, contact_number, safety_score, status)
    VALUES (?, ?, ?, ?, ?, ?, 'Available')
  `);
  insert.run('Alex', 'DL-MH-2024-001', 'LMV', '2027-01-01', '9800000001', 95);
  insert.run('Priya', 'DL-MH-2023-002', 'HMV', '2026-12-31', '9800000002', 88);
}

seedUsers();
seedVehicles();
seedDrivers();

console.log(`Seed complete. Login with any of:
  fleetmanager@transitops.dev / ${SEED_PASSWORD}
  driver@transitops.dev / ${SEED_PASSWORD}
  safety@transitops.dev / ${SEED_PASSWORD}
  finance@transitops.dev / ${SEED_PASSWORD}`);
