const Database = require('better-sqlite3');
const db = new Database('aqi.db');

db.prepare(`
  CREATE TABLE IF NOT EXISTS aqi (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    city TEXT,
    aqi INTEGER,
    timestamp TEXT
  )
`).run();

module.exports = db;
