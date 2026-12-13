CREATE TABLE saved_meals (
  user_id INTEGER NOT NULL,
  uid TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at REAL NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, uid)
);

CREATE TABLE saved_meal_items (
  user_id INTEGER NOT NULL,
  uid TEXT NOT NULL,
  meal_uid TEXT NOT NULL,
  name TEXT NOT NULL,
  barcode TEXT,
  calories REAL,
  carbs REAL,
  protein REAL,
  fat REAL,
  grams REAL,
  PRIMARY KEY (user_id, uid)
);

CREATE INDEX saved_meal_items_meal ON saved_meal_items (user_id, meal_uid);
