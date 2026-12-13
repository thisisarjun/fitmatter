import * as SQLite from 'expo-sqlite';
import { CloudEntry, CloudLog } from '../logic/backup';
import { Goal } from '../logic/goal';
import { Eaten } from '../logic/macros';
import { Food, key } from '../logic/foods';
import { Meal } from '../logic/meals';

export type NewEntry = Food & { meal: Meal; day: string };
export type Entry = NewEntry & { id: number };

type Row = { id: number; name: string; barcode: string | null; calories: number | null; carbs: number | null; protein: number | null; fat: number | null; grams: number | null; meal: Meal; day: string };

const COLUMNS = 'id, name, barcode, calories, carbs, protein, fat, grams, meal, day';
const NEWEST_FIRST = 'created_at DESC, id DESC';
const SAVE_GOAL = 'INSERT OR REPLACE INTO goal (id, calories, carbs, protein, fat) VALUES (1, ?, ?, ?, ?)';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function toEntry({ carbs, protein, fat, ...rest }: Row): Entry {
  return { ...rest, macros: { carbs, protein, fat } };
}

const createEntriesTable = (name: string) => `
  CREATE TABLE ${name} (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    barcode TEXT,
    carbs REAL NOT NULL,
    protein REAL NOT NULL,
    fat REAL NOT NULL,
    grams REAL,
    meal TEXT NOT NULL,
    day TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
`;

function getDb() {
  dbPromise ??= SQLite.openDatabaseAsync('fitmatter.db').then(async (db) => {
    await db.execAsync('PRAGMA foreign_keys = ON');
    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    const version = row?.user_version ?? 0;
    // Wipes pre-Phase-1 test data; later schema changes must migrate instead.
    if (version < 2) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          DROP TABLE IF EXISTS entries;
          DROP TABLE IF EXISTS foods;
          ${createEntriesTable('entries')}
          PRAGMA user_version = 3;
        `);
      });
    } else if (version === 2) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          ${createEntriesTable('entries_new')}
          INSERT INTO entries_new (id, name, barcode, carbs, protein, fat, grams, meal, day, created_at)
            SELECT e.id, f.name, f.barcode, f.carbs * e.grams / 100, f.protein * e.grams / 100, f.fat * e.grams / 100,
              e.grams, e.meal, strftime('%Y-%m-%d', e.created_at / 1000, 'unixepoch', 'localtime'), e.created_at
            FROM entries e JOIN foods f ON f.id = e.food_id;
          DROP TABLE entries;
          DROP TABLE foods;
          ALTER TABLE entries_new RENAME TO entries;
          PRAGMA user_version = 3;
        `);
      });
    }
    await db.execAsync(
      'CREATE TABLE IF NOT EXISTS goal (id INTEGER PRIMARY KEY CHECK (id = 1), carbs REAL NOT NULL, protein REAL NOT NULL, fat REAL NOT NULL)',
    );
    const current = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    if ((current?.user_version ?? 0) < 4) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          ALTER TABLE entries ADD COLUMN uid TEXT;
          UPDATE entries SET uid = lower(hex(randomblob(16)));
          CREATE UNIQUE INDEX entries_uid ON entries (uid);
          CREATE TABLE waiting (seq INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL UNIQUE);
          CREATE TABLE backup_state (id INTEGER PRIMARY KEY CHECK (id = 1), backed_up_at INTEGER NOT NULL);
          INSERT INTO waiting (uid) SELECT uid FROM entries ORDER BY id;
          INSERT INTO waiting (uid) SELECT 'goal' FROM goal;
          CREATE TRIGGER entries_inserted AFTER INSERT ON entries BEGIN INSERT OR REPLACE INTO waiting (uid) VALUES (NEW.uid); END;
          CREATE TRIGGER entries_updated AFTER UPDATE ON entries BEGIN INSERT OR REPLACE INTO waiting (uid) VALUES (NEW.uid); END;
          CREATE TRIGGER entries_deleted AFTER DELETE ON entries BEGIN INSERT OR REPLACE INTO waiting (uid) VALUES (OLD.uid); END;
          CREATE TRIGGER goal_inserted AFTER INSERT ON goal BEGIN INSERT OR REPLACE INTO waiting (uid) VALUES ('goal'); END;
          CREATE TRIGGER goal_deleted AFTER DELETE ON goal BEGIN INSERT OR REPLACE INTO waiting (uid) VALUES ('goal'); END;
          PRAGMA user_version = 4;
        `);
      });
    }
    if ((current?.user_version ?? 0) < 5) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          CREATE TABLE entries_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uid TEXT,
            name TEXT NOT NULL,
            barcode TEXT,
            calories REAL,
            carbs REAL,
            protein REAL,
            fat REAL,
            grams REAL,
            meal TEXT NOT NULL,
            day TEXT NOT NULL,
            created_at INTEGER NOT NULL
          );
          INSERT INTO entries_new (id, uid, name, barcode, carbs, protein, fat, grams, meal, day, created_at)
            SELECT id, uid, name, barcode, carbs, protein, fat, grams, meal, day, created_at FROM entries;
          DROP TABLE entries;
          ALTER TABLE entries_new RENAME TO entries;
          CREATE UNIQUE INDEX entries_uid ON entries (uid);
          CREATE TRIGGER entries_inserted AFTER INSERT ON entries BEGIN INSERT OR REPLACE INTO waiting (uid) VALUES (NEW.uid); END;
          CREATE TRIGGER entries_updated AFTER UPDATE ON entries BEGIN INSERT OR REPLACE INTO waiting (uid) VALUES (NEW.uid); END;
          CREATE TRIGGER entries_deleted AFTER DELETE ON entries BEGIN INSERT OR REPLACE INTO waiting (uid) VALUES (OLD.uid); END;
          PRAGMA user_version = 5;
        `);
      });
    }
    if ((current?.user_version ?? 0) < 6) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          CREATE TABLE goal_new (id INTEGER PRIMARY KEY CHECK (id = 1), calories REAL NOT NULL, carbs REAL, protein REAL, fat REAL);
          INSERT INTO goal_new (id, calories, carbs, protein, fat) SELECT id, carbs * 4 + protein * 4 + fat * 9, carbs, protein, fat FROM goal;
          DROP TABLE goal;
          ALTER TABLE goal_new RENAME TO goal;
          CREATE TRIGGER goal_inserted AFTER INSERT ON goal BEGIN INSERT OR REPLACE INTO waiting (uid) VALUES ('goal'); END;
          CREATE TRIGGER goal_deleted AFTER DELETE ON goal BEGIN INSERT OR REPLACE INTO waiting (uid) VALUES ('goal'); END;
          PRAGMA user_version = 6;
        `);
      });
    }
    if ((current?.user_version ?? 0) < 7) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          CREATE TABLE favorites (
            key TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            barcode TEXT,
            calories REAL,
            carbs REAL,
            protein REAL,
            fat REAL,
            grams REAL
          );
          PRAGMA user_version = 7;
        `);
      });
    }
    if ((current?.user_version ?? 0) < 8) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          CREATE TABLE saved_meals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uid TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL COLLATE NOCASE UNIQUE,
            created_at INTEGER NOT NULL
          );
          CREATE TABLE saved_meal_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            uid TEXT NOT NULL UNIQUE,
            saved_meal_id INTEGER NOT NULL REFERENCES saved_meals(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            barcode TEXT,
            calories REAL,
            carbs REAL,
            protein REAL,
            fat REAL,
            grams REAL
          );
          PRAGMA user_version = 8;
        `);
      });
    }
    if ((current?.user_version ?? 0) < 9) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          CREATE TABLE weights (uid TEXT PRIMARY KEY, day TEXT NOT NULL UNIQUE, kg REAL NOT NULL);
          PRAGMA user_version = 9;
        `);
      });
    }
    return db;
  }).catch((error) => {
    dbPromise = null;
    throw error;
  });
  return dbPromise;
}

const SAVE_FAVORITE = 'INSERT OR REPLACE INTO favorites (key, name, barcode, calories, carbs, protein, fat, grams) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';

function favoriteValues({ name, barcode, calories, macros, grams }: Food) {
  return [key({ name }), name, barcode, calories, macros.carbs, macros.protein, macros.fat, grams];
}

let queue: Promise<unknown> = Promise.resolve();

function serial<T>(task: (db: SQLite.SQLiteDatabase) => Promise<T>): Promise<T> {
  const run = queue.then(async () => task(await getDb()));
  queue = run.catch(() => {});
  return run;
}

export async function saveEntry({ name, barcode, calories, macros, grams, meal, day }: NewEntry) {
  return serial(async (db) => {
    await db.runAsync(
      'INSERT INTO entries (uid, name, barcode, calories, carbs, protein, fat, grams, meal, day, created_at) VALUES (lower(hex(randomblob(16))), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      name, barcode, calories, macros.carbs, macros.protein, macros.fat, grams, meal, day, Date.now(),
    );
    const star = { name, barcode, calories, macros, grams };
    if (await db.getFirstAsync('SELECT 1 FROM favorites WHERE key = ?', key(star))) await db.runAsync(SAVE_FAVORITE, ...favoriteValues(star));
  });
}

export async function copyMeal(from: string, meal: Meal, to: string) {
  return serial(async (db) => {
    await db.runAsync(
      `INSERT INTO entries (uid, name, barcode, calories, carbs, protein, fat, grams, meal, day, created_at)
        SELECT lower(hex(randomblob(16))), name, barcode, calories, carbs, protein, fat, grams, meal, ?, ? FROM entries WHERE day = ? AND meal = ? ORDER BY created_at, id`,
      to, Date.now(), from, meal,
    );
  });
}

export type SavedMeal = { id: number; name: string; foods: Food[] };

export async function saveSavedMeal(name: string, day: string, meal: Meal) {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('A Saved meal needs a name');
  return serial(async (db) => {
    await db.withTransactionAsync(async () => {
      const { lastInsertRowId } = await db.runAsync(
        'INSERT INTO saved_meals (uid, name, created_at) VALUES (lower(hex(randomblob(16))), ?, ?)',
        trimmed, Date.now(),
      );
      const { changes } = await db.runAsync(
        `INSERT INTO saved_meal_items (uid, saved_meal_id, name, barcode, calories, carbs, protein, fat, grams)
          SELECT lower(hex(randomblob(16))), ?, name, barcode, calories, carbs, protein, fat, grams FROM entries WHERE day = ? AND meal = ? ORDER BY created_at, id`,
        lastInsertRowId, day, meal,
      );
      if (changes === 0) throw new Error('No Entries to save');
    });
  });
}

export async function getSavedMeals(): Promise<SavedMeal[]> {
  const db = await getDb();
  const meals = await db.getAllAsync<{ id: number; name: string }>('SELECT id, name FROM saved_meals ORDER BY name');
  const items = await db.getAllAsync<Row & { savedMealId: number }>(
    `SELECT id, saved_meal_id AS savedMealId, name, barcode, calories, carbs, protein, fat, grams, '' AS meal, '' AS day FROM saved_meal_items ORDER BY id`,
  );
  return meals.map(({ id, name }) => ({ id, name, foods: items.filter((i) => i.savedMealId === id).map(toFood) }));
}

export async function logSavedMeal(id: number, meal: Meal, day: string) {
  return serial(async (db) => {
    await db.withTransactionAsync(async () => {
      const { changes } = await db.runAsync(
        `INSERT INTO entries (uid, name, barcode, calories, carbs, protein, fat, grams, meal, day, created_at)
          SELECT lower(hex(randomblob(16))), name, barcode, calories, carbs, protein, fat, grams, ?, ?, ? FROM saved_meal_items WHERE saved_meal_id = ? ORDER BY id`,
        meal, day, Date.now(), id,
      );
      if (changes === 0) throw new Error('Saved meal not found');
    });
  });
}

export async function renameSavedMeal(id: number, name: string) {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('A Saved meal needs a name');
  return serial(async (db) => {
    await db.runAsync('UPDATE saved_meals SET name = ? WHERE id = ?', trimmed, id);
  });
}

export async function removeSavedMealFood(id: number, index: number) {
  return serial(async (db) => {
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        'DELETE FROM saved_meal_items WHERE id = (SELECT id FROM saved_meal_items WHERE saved_meal_id = ? ORDER BY id LIMIT 1 OFFSET ?)',
        id, index,
      );
      await db.runAsync('DELETE FROM saved_meals WHERE id = ? AND NOT EXISTS (SELECT 1 FROM saved_meal_items WHERE saved_meal_id = ?)', id, id);
    });
  });
}

export async function deleteSavedMeal(id: number) {
  return serial(async (db) => {
    await db.runAsync('DELETE FROM saved_meals WHERE id = ?', id);
  });
}

export async function updateEntry(id: number, { name, barcode, calories, macros, grams, meal }: Omit<NewEntry, 'day'>) {
  return serial(async (db) => {
    const old = await db.getFirstAsync<{ name: string }>('SELECT name FROM entries WHERE id = ?', id);
    await db.runAsync(
      'UPDATE entries SET name = ?, barcode = ?, calories = ?, carbs = ?, protein = ?, fat = ?, grams = ?, meal = ? WHERE id = ?',
      name, barcode, calories, macros.carbs, macros.protein, macros.fat, grams, meal, id,
    );
    if (old && (await db.getFirstAsync('SELECT 1 FROM favorites WHERE key = ?', key(old)))) {
      await db.runAsync('DELETE FROM favorites WHERE key = ?', key(old));
      await db.runAsync(SAVE_FAVORITE, ...favoriteValues({ name, barcode, calories, macros, grams }));
    }
  });
}

export async function getFavorites(): Promise<Food[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>('SELECT name, barcode, calories, carbs, protein, fat, grams FROM favorites ORDER BY rowid');
  return rows.map(toFood);
}

export async function setFavorite(food: Food, on: boolean) {
  return serial(async (db) => {
    if (on) await db.runAsync(SAVE_FAVORITE, ...favoriteValues(food));
    else await db.runAsync('DELETE FROM favorites WHERE key = ?', key(food));
  });
}

export async function deleteEntry(id: number) {
  return serial(async (db) => {
    await db.runAsync('DELETE FROM entries WHERE id = ?', id);
  });
}

export async function getEntries(day: string): Promise<Entry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(`SELECT ${COLUMNS} FROM entries WHERE day = ? ORDER BY ${NEWEST_FIRST}`, day);
  return rows.map(toEntry);
}

export async function getEntriesSince(day: string): Promise<(Eaten & { day: string })[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(`SELECT ${COLUMNS} FROM entries WHERE day >= ?`, day);
  return rows.map((row) => {
    const { day, macros, calories } = toEntry(row);
    return { day, macros, calories };
  });
}

export async function getLoggedDays(): Promise<string[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ day: string }>('SELECT DISTINCT day FROM entries');
  return rows.map((r) => r.day);
}

function toFood(row: Row): Food {
  const { name, barcode, calories, macros, grams } = toEntry(row);
  return { name, barcode, calories, macros, grams };
}

export async function getFoods(): Promise<Food[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(`SELECT ${COLUMNS} FROM entries ORDER BY ${NEWEST_FIRST}`);
  return rows.map(toFood);
}

export async function getFoodByBarcode(barcode: string): Promise<Food | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<Row>(`SELECT ${COLUMNS} FROM entries WHERE barcode = ? ORDER BY ${NEWEST_FIRST} LIMIT 1`, barcode);
  return row ? toFood(row) : null;
}

export async function getGoal(): Promise<Goal | null> {
  const db = await getDb();
  return db.getFirstAsync<Goal>('SELECT calories, carbs, protein, fat FROM goal WHERE id = 1');
}

export async function saveGoal(goal: Goal) {
  return serial(async (db) => {
    await db.runAsync(SAVE_GOAL, goal.calories, goal.carbs, goal.protein, goal.fat);
  });
}

export type Weight = { day: string; kg: number };

export async function saveWeight(day: string, kg: number) {
  return serial(async (db) => {
    await db.runAsync(
      'INSERT INTO weights (uid, day, kg) VALUES (lower(hex(randomblob(16))), ?, ?) ON CONFLICT (day) DO UPDATE SET kg = excluded.kg',
      day, Math.round(kg * 10) / 10,
    );
  });
}

export async function deleteWeight(day: string) {
  return serial(async (db) => {
    await db.runAsync('DELETE FROM weights WHERE day = ?', day);
  });
}

export async function getWeight(day: string): Promise<Weight | null> {
  const db = await getDb();
  return db.getFirstAsync<Weight>('SELECT day, kg FROM weights WHERE day = ?', day);
}

export async function getLatestWeight(): Promise<Weight | null> {
  const db = await getDb();
  return db.getFirstAsync<Weight>('SELECT day, kg FROM weights ORDER BY day DESC LIMIT 1');
}

export async function getWeights(): Promise<Weight[]> {
  const db = await getDb();
  return db.getAllAsync<Weight>('SELECT day, kg FROM weights ORDER BY day');
}

type WaitingRow = Row & { seq: number; uid: string; createdAt: number; gCalories: number | null; gCarbs: number | null; gProtein: number | null; gFat: number | null };

export async function getWaiting() {
  return serial(async (db) => {
    const rows = await db.getAllAsync<WaitingRow>(
      `SELECT w.seq, w.uid, e.id, e.name, e.barcode, e.calories, e.carbs, e.protein, e.fat, e.grams, e.meal, e.day, e.created_at AS createdAt,
          g.calories AS gCalories, g.carbs AS gCarbs, g.protein AS gProtein, g.fat AS gFat
        FROM waiting w LEFT JOIN entries e ON e.uid = w.uid LEFT JOIN goal g ON w.uid = 'goal'
        ORDER BY w.seq LIMIT 40`,
    );
    const changes: { entries: CloudEntry[]; deleted: string[]; goal?: Goal | null } = { entries: [], deleted: [] };
    for (const row of rows) {
      if (row.uid === 'goal') {
        changes.goal = row.gCalories === null ? null : { calories: row.gCalories, carbs: row.gCarbs, protein: row.gProtein, fat: row.gFat };
      } else if (row.name === null) {
        changes.deleted.push(row.uid);
      } else {
        const { name, barcode, calories, macros, grams, meal, day } = toEntry(row);
        changes.entries.push({ uid: row.uid, name, barcode, calories, macros, grams, meal, day, createdAt: row.createdAt });
      }
    }
    return { seqs: rows.map((row) => row.seq), changes };
  });
}

export async function confirmSent(seqs: number[]) {
  return serial(async (db) => {
    await db.withTransactionAsync(async () => {
      await db.runAsync(`DELETE FROM waiting WHERE seq IN (${seqs.map(() => '?').join(', ')})`, ...seqs);
      await db.runAsync('INSERT OR REPLACE INTO backup_state (id, backed_up_at) VALUES (1, ?)', Date.now());
    });
  });
}

// On a new account every change goes to it from scratch: either everything on the phone, or nothing.
export async function resetWaiting(queueEverything: boolean) {
  return serial(async (db) => {
    await db.withTransactionAsync(async () => {
      await db.execAsync('DELETE FROM waiting; DELETE FROM backup_state;');
      if (queueEverything) {
        await db.execAsync(`
          INSERT INTO waiting (uid) SELECT uid FROM entries ORDER BY id;
          INSERT INTO waiting (uid) SELECT 'goal' FROM goal;
        `);
      }
    });
  });
}

export async function wipe() {
  return serial(async (db) => {
    await db.withTransactionAsync(async () => {
      await db.execAsync('DELETE FROM entries; DELETE FROM goal; DELETE FROM waiting; DELETE FROM backup_state; DELETE FROM favorites; DELETE FROM saved_meal_items; DELETE FROM saved_meals; DELETE FROM weights;');
    });
  });
}

export async function getBackupStatus(): Promise<{ waiting: number; backedUpAt: number | null }> {
  return serial(async (db) => {
    const count = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM waiting');
    const state = await db.getFirstAsync<{ backed_up_at: number }>('SELECT backed_up_at FROM backup_state WHERE id = 1');
    return { waiting: count?.n ?? 0, backedUpAt: state?.backed_up_at ?? null };
  });
}

export async function restoreCloud({ entries, goal }: CloudLog) {
  return serial(async (db) => {
    await db.withTransactionAsync(async () => {
      const count = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM waiting');
      if (count && count.n > 0) throw new Error('Changes are still waiting to be copied');
      await db.execAsync('DELETE FROM entries; DELETE FROM goal;');
      for (const { uid, name, barcode, calories, macros, grams, meal, day, createdAt } of entries) {
        await db.runAsync(
          'INSERT INTO entries (uid, name, barcode, calories, carbs, protein, fat, grams, meal, day, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          uid, name, barcode, calories, macros.carbs, macros.protein, macros.fat, grams, meal, day, createdAt,
        );
      }
      if (goal) await db.runAsync(SAVE_GOAL, goal.calories, goal.carbs, goal.protein, goal.fat);
      await db.execAsync('DELETE FROM waiting');
      await db.runAsync('INSERT OR REPLACE INTO backup_state (id, backed_up_at) VALUES (1, ?)', Date.now());
    });
  });
}

// Signing in: keep everything on the phone, add what the account has, send only what the account lacks.
export async function mergeCloud({ entries, goal }: CloudLog) {
  return serial(async (db) => {
    await db.withTransactionAsync(async () => {
      const phoneHadGoal = !!(await db.getFirstAsync('SELECT 1 FROM goal'));
      for (const { uid, name, barcode, calories, macros, grams, meal, day, createdAt } of entries) {
        await db.runAsync(
          'INSERT OR IGNORE INTO entries (uid, name, barcode, calories, carbs, protein, fat, grams, meal, day, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          uid, name, barcode, calories, macros.carbs, macros.protein, macros.fat, grams, meal, day, createdAt,
        );
      }
      if (goal && !phoneHadGoal) await db.runAsync(SAVE_GOAL, goal.calories, goal.carbs, goal.protein, goal.fat);
      await db.execAsync('DELETE FROM waiting; DELETE FROM backup_state; INSERT INTO waiting (uid) SELECT uid FROM entries ORDER BY id;');
      for (const { uid } of entries) await db.runAsync('DELETE FROM waiting WHERE uid = ?', uid);
      if (phoneHadGoal) await db.execAsync("INSERT INTO waiting (uid) VALUES ('goal')");
    });
  });
}
