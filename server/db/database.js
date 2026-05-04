/**
 * Database Initialization & Connection
 * SQLite database with schema for experiment storage and results
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'experiments.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) console.error('Database connection error:', err);
  else console.log(`✓ Connected to SQLite: ${dbPath}`);
});

// Initialize tables
function initializeDatabase() {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      // Experiments table
      db.run(`
        CREATE TABLE IF NOT EXISTS experiments (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          name TEXT NOT NULL,
          description TEXT,
          status TEXT DEFAULT 'draft',
          
          -- Experiment configuration
          crA REAL NOT NULL,
          crB REAL NOT NULL,
          nA INTEGER NOT NULL,
          nB INTEGER NOT NULL,
          alpha REAL DEFAULT 0.05,
          tail TEXT DEFAULT 'two',
          nSim INTEGER DEFAULT 1000,
          
          -- Bias simulation parameters
          noise REAL DEFAULT 0,
          biasPct REAL DEFAULT 0,
          noveltyPct REAL DEFAULT 0,
          
          -- Timestamps
          createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
          updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
          
          UNIQUE(name)
        )
      `, (err) => {
        if (err) console.error('Create experiments table error:', err);
      });

      // Results table
      db.run(`
        CREATE TABLE IF NOT EXISTS results (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          experimentId INTEGER NOT NULL,
          
          -- Test statistics
          zStatistic REAL,
          pValue REAL,
          significant BOOLEAN,
          
          -- Effect sizes
          absoluteLift REAL,
          relativeLift REAL,
          cohensH REAL,
          mde REAL,
          
          -- Confidence intervals (JSON stored as text)
          ciA TEXT,
          ciB TEXT,
          ciDiff TEXT,
          
          -- Power analysis
          empiricalPower REAL,
          theoreticalPower REAL,
          typeIRate REAL,
          typeIIRate REAL,
          
          -- Observed proportions
          obsA REAL,
          obsB REAL,
          
          -- Raw data (simulation output)
          pValues TEXT,
          zStats TEXT,
          
          -- Metadata
          createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
          
          FOREIGN KEY (experimentId) REFERENCES experiments(id) ON DELETE CASCADE
        )
      `, (err) => {
        if (err) console.error('Create results table error:', err);
      });

      resolve();
    });
  });
}

// Helper functions
function runAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
}

function getAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function allAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows || []);
    });
  });
}

module.exports = {
  db,
  initializeDatabase,
  runAsync,
  getAsync,
  allAsync,
};
