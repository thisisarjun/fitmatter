import { openTestDb } from './testDb';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

const macros = { carbs: 20, protein: 10, fat: 5 };
let file: ReturnType<typeof openTestDb>;
let open: jest.Mock;
let db: typeof import('./db');

function launch() {
  jest.resetModules();
  open = require('expo-sqlite').openDatabaseAsync;
  open.mockReset().mockResolvedValue(file);
  db = require('./db');
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 2, 10, 12) });
  file = openTestDb();
  launch();
});
afterEach(() => jest.useRealTimers());

test('retries opening the database after a failure', async () => {
  open.mockRejectedValueOnce(new Error('disk busy'));

  await expect(db.getEntryTimestamps()).rejects.toThrow('disk busy');
  await expect(db.getEntryTimestamps()).resolves.toEqual([]);
});

test('saves two Foods without a barcode', async () => {
  await db.saveEntry(null, 'Banana', macros, 100, 'breakfast');
  jest.setSystemTime(new Date(2026, 2, 10, 12, 0, 1));
  await db.saveEntry(null, 'Apple', macros, 100, 'snacks');

  expect(await db.getRecentFoods()).toMatchObject([
    { name: 'Apple', barcode: null },
    { name: 'Banana', barcode: null },
  ]);
});

test('logs a Food again by id', async () => {
  await db.saveEntry(null, 'Banana', macros, 100, 'breakfast');
  const [food] = await db.getRecentFoods();
  jest.setSystemTime(new Date(2026, 2, 10, 12, 0, 1));
  await db.saveEntryForFood(food.id, 50, 'dinner');

  const entries = await db.getTodayEntries();
  expect(entries).toMatchObject([
    { name: 'Banana', grams: 50, meal: 'dinner' },
    { name: 'Banana', grams: 100, meal: 'breakfast' },
  ]);
  expect(await db.getRecentFoods()).toHaveLength(1);
});

test('finds a Food by barcode', async () => {
  await db.saveEntry('123', 'Oats', macros, 40, 'lunch');

  expect(await db.getFood('123')).toMatchObject({ barcode: '123', name: 'Oats' });
  expect(await db.getFood('999')).toBeNull();
});

test('does not save an Entry when the barcode is taken', async () => {
  await db.saveEntry('123', 'Oats', macros, 40, 'lunch');

  await expect(db.saveEntry('123', 'Oats', macros, 40, 'lunch')).rejects.toThrow();
  expect(await db.getTodayEntries()).toHaveLength(1);
});

test('replaces the old tables once', async () => {
  file = openTestDb();
  await file.execAsync(`
    CREATE TABLE foods (
      barcode TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      carbs REAL NOT NULL,
      protein REAL NOT NULL,
      fat REAL NOT NULL,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      barcode TEXT NOT NULL REFERENCES foods(barcode),
      grams REAL NOT NULL,
      created_at INTEGER NOT NULL
    );
    INSERT INTO foods VALUES ('123', 'Oats', 60, 10, 7, ${Date.now()});
    INSERT INTO entries (barcode, grams, created_at) VALUES ('123', 40, ${Date.now()});
  `);
  launch();

  expect(await db.getTodayEntries()).toEqual([]);
  await db.saveEntry(null, 'Banana', macros, 100, 'breakfast');
  launch();

  expect(await db.getTodayEntries()).toMatchObject([{ name: 'Banana' }]);
});

test('edits an Entry without moving its day', async () => {
  await db.saveEntry('123', 'Oats', macros, 40, 'lunch');
  const saved = await db.getEntryTimestamps();

  jest.setSystemTime(new Date(2026, 2, 11, 12));
  await db.updateEntry(1, 250, 'dinner');

  expect(await db.getEntryTimestamps()).toEqual(saved);
  jest.setSystemTime(new Date(2026, 2, 10, 13));
  expect(await db.getTodayEntries()).toMatchObject([{ grams: 250, meal: 'dinner' }]);
});

test('deletes an Entry but keeps its Food', async () => {
  await db.saveEntry('123', 'Oats', macros, 40, 'lunch');

  await db.deleteEntry(1);

  expect(await db.getTodayEntries()).toEqual([]);
  expect(await db.getFood('123')).toMatchObject({ name: 'Oats' });
});
