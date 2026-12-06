import * as SQLite from 'expo-sqlite';
import { Macros, entryMacros } from './macros';
import { Meal } from './meals';

export type Food = { id: number; barcode: string | null; name: string; per100g: Macros };
export type TodayEntry = { id: number; name: string; grams: number; meal: Meal; macros: Macros; foodId: number; per100g: Macros };

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function getDb() {
  dbPromise ??= SQLite.openDatabaseAsync('fitmatter.db').then(async (db) => {
    await db.execAsync('PRAGMA foreign_keys = ON');
    const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    // Wipes pre-Phase-1 test data; later schema changes must migrate instead.
    if ((row?.user_version ?? 0) < 2) {
      await db.withTransactionAsync(async () => {
        await db.execAsync(`
          DROP TABLE IF EXISTS entries;
          DROP TABLE IF EXISTS foods;
          CREATE TABLE foods (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            barcode TEXT UNIQUE,
            name TEXT NOT NULL,
            carbs REAL NOT NULL,
            protein REAL NOT NULL,
            fat REAL NOT NULL,
            created_at INTEGER NOT NULL
          );
          CREATE TABLE entries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            food_id INTEGER NOT NULL REFERENCES foods(id),
            grams REAL NOT NULL,
            meal TEXT NOT NULL,
            created_at INTEGER NOT NULL
          );
          PRAGMA user_version = 2;
        `);
      });
    }
    await db.execAsync(
      'CREATE TABLE IF NOT EXISTS goal (id INTEGER PRIMARY KEY CHECK (id = 1), carbs REAL NOT NULL, protein REAL NOT NULL, fat REAL NOT NULL)',
    );
    return db;
  }).catch((error) => {
    dbPromise = null;
    throw error;
  });
  return dbPromise;
}

export async function saveEntry(barcode: string | null, name: string, per100g: Macros, grams: number, meal: Meal) {
  const db = await getDb();
  const now = Date.now();
  await db.withTransactionAsync(async () => {
    const food = await db.runAsync(
      'INSERT INTO foods (barcode, name, carbs, protein, fat, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      barcode, name, per100g.carbs, per100g.protein, per100g.fat, now,
    );
    await db.runAsync('INSERT INTO entries (food_id, grams, meal, created_at) VALUES (?, ?, ?, ?)', food.lastInsertRowId, grams, meal, now);
  });
}

export async function getEntryTimestamps(): Promise<number[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ created_at: number }>('SELECT created_at FROM entries');
  return rows.map((r) => r.created_at);
}

export async function getFood(barcode: string): Promise<Food | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ id: number; barcode: string | null; name: string; carbs: number; protein: number; fat: number }>(
    'SELECT id, barcode, name, carbs, protein, fat FROM foods WHERE barcode = ?',
    barcode,
  );
  if (!row) return null;
  return { id: row.id, barcode: row.barcode, name: row.name, per100g: { carbs: row.carbs, protein: row.protein, fat: row.fat } };
}

export async function getRecentFoods(limit = 10): Promise<Food[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: number; barcode: string | null; name: string; carbs: number; protein: number; fat: number }>(
    `SELECT f.id, f.barcode, f.name, f.carbs, f.protein, f.fat
     FROM entries e JOIN foods f ON f.id = e.food_id
     GROUP BY f.id ORDER BY MAX(e.created_at) DESC LIMIT ?`,
    limit,
  );
  return rows.map((r) => ({ id: r.id, barcode: r.barcode, name: r.name, per100g: { carbs: r.carbs, protein: r.protein, fat: r.fat } }));
}

export async function saveEntryForFood(foodId: number, grams: number, meal: Meal) {
  const db = await getDb();
  await db.runAsync('INSERT INTO entries (food_id, grams, meal, created_at) VALUES (?, ?, ?, ?)', foodId, grams, meal, Date.now());
}

export async function getTodayEntries(): Promise<TodayEntry[]> {
  const db = await getDb();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const rows = await db.getAllAsync<{ id: number; foodId: number; name: string; grams: number; meal: Meal; carbs: number; protein: number; fat: number }>(
    `SELECT e.id, e.food_id AS foodId, f.name, e.grams, e.meal, f.carbs, f.protein, f.fat
     FROM entries e JOIN foods f ON f.id = e.food_id
     WHERE e.created_at >= ? ORDER BY e.created_at DESC`,
    startOfToday.getTime(),
  );
  return rows.map(({ carbs, protein, fat, ...rest }) => ({
    ...rest,
    per100g: { carbs, protein, fat },
    macros: entryMacros({ carbs, protein, fat }, rest.grams),
  }));
}

export async function getEntriesSince(start: number): Promise<{ createdAt: number; macros: Macros }[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ createdAt: number; carbs: number; protein: number; fat: number; grams: number }>(
    `SELECT e.created_at AS createdAt, e.grams, f.carbs, f.protein, f.fat
     FROM entries e JOIN foods f ON f.id = e.food_id
     WHERE e.created_at >= ?`,
    start,
  );
  return rows.map((r) => ({ createdAt: r.createdAt, macros: entryMacros(r, r.grams) }));
}

export async function deleteEntry(id: number) {
  const db = await getDb();
  await db.runAsync('DELETE FROM entries WHERE id = ?', id);
}

export async function updateEntry(id: number, grams: number, meal: Meal, food: { id: number; name: string; per100g: Macros }) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE entries SET grams = ?, meal = ? WHERE id = ?', grams, meal, id);
    await db.runAsync(
      'UPDATE foods SET name = ?, carbs = ?, protein = ?, fat = ? WHERE id = ?',
      food.name, food.per100g.carbs, food.per100g.protein, food.per100g.fat, food.id,
    );
  });
}

export async function getGoal(): Promise<Macros | null> {
  const db = await getDb();
  return db.getFirstAsync<Macros>('SELECT carbs, protein, fat FROM goal WHERE id = 1');
}

export async function saveGoal(goal: Macros) {
  const db = await getDb();
  await db.runAsync('INSERT OR REPLACE INTO goal (id, carbs, protein, fat) VALUES (1, ?, ?, ?)', goal.carbs, goal.protein, goal.fat);
}
