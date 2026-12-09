CREATE TABLE goal_new (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  calories REAL NOT NULL,
  carbs REAL,
  protein REAL,
  fat REAL
);

INSERT INTO goal_new (id, calories, carbs, protein, fat)
  SELECT id, carbs * 4 + protein * 4 + fat * 9, carbs, protein, fat FROM goal;

DROP TABLE goal;
ALTER TABLE goal_new RENAME TO goal;
