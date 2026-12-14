CREATE TABLE weights (
  user_id INTEGER NOT NULL,
  uid TEXT NOT NULL,
  day TEXT NOT NULL,
  kg REAL NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, uid)
);

CREATE INDEX weights_day ON weights (user_id, day);
