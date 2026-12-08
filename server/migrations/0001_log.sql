CREATE TABLE entries (
  uid TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  barcode TEXT,
  carbs REAL NOT NULL,
  protein REAL NOT NULL,
  fat REAL NOT NULL,
  grams REAL,
  meal TEXT NOT NULL,
  day TEXT NOT NULL,
  created_at REAL NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE goal (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  carbs REAL NOT NULL,
  protein REAL NOT NULL,
  fat REAL NOT NULL
);
