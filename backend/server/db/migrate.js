const fs = require('fs');
const path = require('path');
const db = require('./db');

const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
db.exec(schema);

// CREATE TABLE IF NOT EXISTS won't add new columns to a database that already
// exists from an older schema version, so patch it in manually if missing.
const maintenanceCols = db.prepare("PRAGMA table_info(maintenance_logs)").all().map(c => c.name);
if (!maintenanceCols.includes('cost')) {
  db.exec("ALTER TABLE maintenance_logs ADD COLUMN cost REAL NOT NULL DEFAULT 0");
  console.log('Applied patch: maintenance_logs.cost column added.');
}

console.log('Migration complete: schema applied.');
