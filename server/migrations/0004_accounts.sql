-- user_id 0 holds the log from before accounts; only the old shared secret reaches it.
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  created_at INTEGER NOT NULL
);

CREATE TABLE entries_new (
  user_id INTEGER NOT NULL,
  uid TEXT NOT NULL,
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
  deleted INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, uid)
);

INSERT INTO entries_new (user_id, uid, name, barcode, calories, carbs, protein, fat, grams, meal, day, created_at, deleted)
  SELECT 0, uid, name, barcode, calories, carbs, protein, fat, grams, meal, day, created_at, deleted FROM entries ORDER BY rowid;

DROP TABLE entries;
ALTER TABLE entries_new RENAME TO entries;

CREATE TABLE goal_new (
  user_id INTEGER PRIMARY KEY,
  calories REAL NOT NULL,
  carbs REAL,
  protein REAL,
  fat REAL
);

INSERT INTO goal_new (user_id, calories, carbs, protein, fat) SELECT 0, calories, carbs, protein, fat FROM goal;

DROP TABLE goal;
ALTER TABLE goal_new RENAME TO goal;
