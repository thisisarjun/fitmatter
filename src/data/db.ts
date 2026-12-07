import * as SQLite from 'expo-sqlite';
import { Backup } from '../logic/backup';
import { Macros } from '../logic/macros';
import { Food } from '../logic/foods';
import { Meal } from '../logic/meals';

export type NewEntry = Food & { meal: Meal; day: string };
export type Entry = NewEntry & { id: number };

type Row = { id: number; name: string; barcode: string | null; carbs: number; protein: number; fat: number; grams: number | null; meal: Meal; day: string };

const COLUMNS = 'id, name, barcode, carbs, protein, fat, grams, meal, day';
const NEWEST_FIRST = 'created_at DESC, id DESC';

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
    return db;
  }).catch((error) => {
    dbPromise = null;
    throw error;
  });
  return dbPromise;
}

export async function saveEntry({ name, barcode, macros, grams, meal, day }: NewEntry) {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO entries (name, barcode, carbs, protein, fat, grams, meal, day, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    name, barcode, macros.carbs, macros.protein, macros.fat, grams, meal, day, Date.now(),
  );
}

export async function copyMeal(from: string, meal: Meal, to: string) {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO entries (name, barcode, carbs, protein, fat, grams, meal, day, created_at)
      SELECT name, barcode, carbs, protein, fat, grams, meal, ?, ? FROM entries WHERE day = ? AND meal = ? ORDER BY created_at, id`,
    to, Date.now(), from, meal,
  );
}

export async function updateEntry(id: number, { name, barcode, macros, grams, meal }: Omit<NewEntry, 'day'>) {
  const db = await getDb();
  await db.runAsync(
    'UPDATE entries SET name = ?, barcode = ?, carbs = ?, protein = ?, fat = ?, grams = ?, meal = ? WHERE id = ?',
    name, barcode, macros.carbs, macros.protein, macros.fat, grams, meal, id,
  );
}

export async function deleteEntry(id: number) {
  const db = await getDb();
  await db.runAsync('DELETE FROM entries WHERE id = ?', id);
}

export async function getEntries(day: string): Promise<Entry[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(`SELECT ${COLUMNS} FROM entries WHERE day = ? ORDER BY ${NEWEST_FIRST}`, day);
  return rows.map(toEntry);
}

export async function getEntriesSince(day: string): Promise<{ day: string; macros: Macros }[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(`SELECT ${COLUMNS} FROM entries WHERE day >= ?`, day);
  return rows.map((row) => {
    const { day, macros } = toEntry(row);
    return { day, macros };
  });
}

export async function getLoggedDays(): Promise<string[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ day: string }>('SELECT DISTINCT day FROM entries');
  return rows.map((r) => r.day);
}

function toFood(row: Row): Food {
  const { name, barcode, macros, grams } = toEntry(row);
  return { name, barcode, macros, grams };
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

export async function getGoal(): Promise<Macros | null> {
  const db = await getDb();
  return db.getFirstAsync<Macros>('SELECT carbs, protein, fat FROM goal WHERE id = 1');
}

export async function saveGoal(goal: Macros) {
  const db = await getDb();
  await db.runAsync('INSERT OR REPLACE INTO goal (id, carbs, protein, fat) VALUES (1, ?, ?, ?)', goal.carbs, goal.protein, goal.fat);
}

export async function readBackup(): Promise<Backup> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row & { createdAt: number }>(`SELECT ${COLUMNS}, created_at AS createdAt FROM entries ORDER BY id`);
  const entries = rows.map(({ id, carbs, protein, fat, ...rest }) => ({ ...rest, macros: { carbs, protein, fat } }));
  return { entries, goal: await getGoal() };
}

export async function restoreBackup({ entries, goal }: Backup) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.execAsync('DELETE FROM entries; DELETE FROM goal;');
    for (const { name, barcode, macros, grams, meal, day, createdAt } of entries) {
      await db.runAsync(
        'INSERT INTO entries (name, barcode, carbs, protein, fat, grams, meal, day, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        name, barcode, macros.carbs, macros.protein, macros.fat, grams, meal, day, createdAt,
      );
    }
    if (goal) await saveGoal(goal);
  });
}
