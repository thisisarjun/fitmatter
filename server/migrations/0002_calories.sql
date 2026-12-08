CREATE TABLE entries_new (
  uid TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  barcode TEXT,
  calories REAL,
  carbs REAL,
  protein REAL,
  fat REAL,
  grams REAL,
  meal TEXT NOT NULL,
  day TEXT NOT NULL,
  created_at REAL NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);

INSERT INTO entries_new (uid, name, barcode, carbs, protein, fat, grams, meal, day, created_at, deleted)
  SELECT uid, name, barcode, carbs, protein, fat, grams, meal, day, created_at, deleted FROM entries ORDER BY rowid;

DROP TABLE entries;
ALTER TABLE entries_new RENAME TO entries;
