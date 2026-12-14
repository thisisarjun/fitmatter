import { openTestDb } from './testDb';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

const macros = { carbs: 20, protein: 10, fat: 5 };
const caloriesGoal = { calories: 1500, carbs: null, protein: null, fat: null };
const oats = { name: 'Oats', barcode: '123', macros, calories: null as number | null, grams: 40 as number | null, meal: 'lunch' as const, day: '2026-03-10' };
let file: ReturnType<typeof openTestDb>;
let open: jest.Mock;
let db: typeof import('./db');

function launch() {
  jest.resetModules();
  open = require('expo-sqlite').openDatabaseAsync;
  open.mockReset().mockResolvedValue(file);
  db = require('./db');
}

const versionTwoTables = `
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
  CREATE TABLE goal (id INTEGER PRIMARY KEY CHECK (id = 1), carbs REAL NOT NULL, protein REAL NOT NULL, fat REAL NOT NULL);
  INSERT INTO goal VALUES (1, 200, 150, 60);
  PRAGMA user_version = 2;
`;

const lateOnNine = new Date(2026, 2, 9, 23, 30).getTime();

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 2, 10, 12) });
  file = openTestDb();
  launch();
});
afterEach(() => jest.useRealTimers());

test('retries opening the database after a failure', async () => {
  open.mockRejectedValueOnce(new Error('disk busy'));

  await expect(db.getLoggedDays()).rejects.toThrow('disk busy');
  await expect(db.getLoggedDays()).resolves.toEqual([]);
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

  expect(await db.getEntries('2026-03-10')).toEqual([]);
  await db.saveEntry({ ...oats, name: 'Banana', barcode: null });
  launch();

  expect(await db.getEntries('2026-03-10')).toMatchObject([{ name: 'Banana' }]);
});

describe('upgrading from version 2', () => {
  async function seed() {
    file = openTestDb();
    await file.execAsync(versionTwoTables);
    await file.execAsync(`
      INSERT INTO foods VALUES (1, '123', 'Oats', 60, 13, 7, ${lateOnNine});
      INSERT INTO entries (food_id, grams, meal, created_at) VALUES (1, 40, 'lunch', ${lateOnNine});
    `);
    launch();
  }

  test('gives each Entry its own Macros, grams, Meal and local day, once', async () => {
    await seed();

    const [entry] = await db.getEntries('2026-03-09');
    expect(entry).toMatchObject({ name: 'Oats', barcode: '123', grams: 40, meal: 'lunch', day: '2026-03-09' });
    expect(entry.macros.carbs).toBeCloseTo(24);
    expect(entry.macros.protein).toBeCloseTo(5.2);
    expect(entry.macros.fat).toBeCloseTo(2.8);
    expect(await db.getGoal()).toEqual({ calories: 1940, carbs: 200, protein: 150, fat: 60 });

    launch();
    const again = await db.getEntries('2026-03-09');
    expect(again).toHaveLength(1);
    expect(again[0]).toEqual(entry);
  });

  test('drops Foods with no Entries and keeps Entry ids', async () => {
    await seed();
    await file.execAsync(`
      INSERT INTO foods VALUES (2, '999', 'Unused', 1, 1, 1, ${lateOnNine});
      INSERT INTO entries (food_id, grams, meal, created_at) VALUES (1, 100, 'dinner', ${lateOnNine + 1});
    `);
    launch();

    const entries = await db.getEntries('2026-03-09');
    expect(entries.map((e) => e.id)).toEqual([2, 1]);
    expect(await db.getFoodByBarcode('999')).toBeNull();
  });

  test('rolls back whole when it fails, then upgrades once fixed', async () => {
    file = openTestDb();
    await file.execAsync(versionTwoTables.replace('name TEXT NOT NULL', 'name TEXT'));
    await file.execAsync(`
      INSERT INTO foods VALUES (1, '123', 'Oats', 60, 13, 7, ${lateOnNine});
      INSERT INTO foods VALUES (2, '456', NULL, 1, 1, 1, ${lateOnNine});
      INSERT INTO entries (food_id, grams, meal, created_at) VALUES (1, 40, 'lunch', ${lateOnNine});
      INSERT INTO entries (food_id, grams, meal, created_at) VALUES (2, 40, 'lunch', ${lateOnNine});
    `);
    launch();

    await expect(db.getLoggedDays()).rejects.toThrow();

    const tables = await file.getAllAsync("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name");
    expect(tables).toEqual([{ name: 'entries' }, { name: 'foods' }, { name: 'goal' }, { name: 'sqlite_sequence' }]);
    expect(await file.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 2 });
    expect(await file.getAllAsync('SELECT id, food_id, grams FROM entries ORDER BY id')).toEqual([
      { id: 1, food_id: 1, grams: 40 },
      { id: 2, food_id: 2, grams: 40 },
    ]);

    await file.execAsync("UPDATE foods SET name = 'Rice' WHERE id = 2");
    launch();
    expect(await db.getEntries('2026-03-09')).toHaveLength(2);
  });
});

test('edits one of two Oats Entries and leaves the other and its day alone', async () => {
  await db.saveEntry({ ...oats, day: '2026-03-08' });
  jest.setSystemTime(new Date(2026, 2, 10, 12, 0, 1));
  await db.saveEntry(oats);
  const [today] = await db.getEntries('2026-03-10');

  jest.setSystemTime(new Date(2026, 2, 12, 12));
  await db.updateEntry(today.id, {
    name: 'Rolled oats',
    barcode: '123',
    macros: { carbs: 30, protein: 11, fat: 6 },
    calories: null,
    grams: 60,
    meal: 'dinner',
  });

  expect(await db.getEntries('2026-03-10')).toMatchObject([
    { name: 'Rolled oats', macros: { carbs: 30, protein: 11, fat: 6 }, grams: 60, meal: 'dinner', day: '2026-03-10' },
  ]);
  expect(await db.getEntries('2026-03-08')).toMatchObject([
    { name: 'Oats', macros, grams: 40, meal: 'lunch', day: '2026-03-08' },
  ]);
});

test('saves and loads an Entry without grams', async () => {
  await db.saveEntry({ ...oats, grams: null });

  expect(await db.getEntries('2026-03-10')).toMatchObject([{ name: 'Oats', grams: null }]);
});

test('puts an Entry saved for a past day in that day and in Logged days only', async () => {
  await db.saveEntry({ ...oats, day: '2026-03-08' });

  expect(await db.getEntries('2026-03-08')).toHaveLength(1);
  expect(await db.getEntries('2026-03-10')).toEqual([]);
  expect(await db.getLoggedDays()).toEqual(['2026-03-08']);
});

test('lists Logged days once each', async () => {
  await db.saveEntry(oats);
  await db.saveEntry(oats);
  await db.saveEntry({ ...oats, day: '2026-03-08' });

  expect((await db.getLoggedDays()).sort()).toEqual(['2026-03-08', '2026-03-10']);
});

test('lists a day last logged first', async () => {
  await db.saveEntry({ ...oats, name: 'First' });
  await db.saveEntry({ ...oats, name: 'Second' });
  jest.setSystemTime(new Date(2026, 2, 10, 12, 0, 1));
  await db.saveEntry({ ...oats, name: 'Third' });

  expect((await db.getEntries('2026-03-10')).map((e) => e.name)).toEqual(['Third', 'Second', 'First']);
});

test('deletes an Entry and no other', async () => {
  await db.saveEntry(oats);
  await db.saveEntry({ ...oats, name: 'Banana', barcode: null });
  const [banana] = await db.getEntries('2026-03-10');

  await db.deleteEntry(banana.id);

  expect(await db.getEntries('2026-03-10')).toMatchObject([{ name: 'Oats' }]);
});

describe('getFoodByBarcode', () => {
  test('returns the last logged numbers even when logged for an earlier day', async () => {
    await db.saveEntry({ ...oats, macros: { carbs: 1, protein: 1, fat: 1 }, day: '2026-03-10' });
    jest.setSystemTime(new Date(2026, 2, 10, 12, 0, 1));
    await db.saveEntry({ ...oats, name: 'Oats late', day: '2026-03-01' });

    expect(await db.getFoodByBarcode('123')).toEqual({ name: 'Oats late', barcode: '123', macros, calories: null, grams: 40 });
  });

  test('is null for an unknown barcode and once its only Entry is deleted', async () => {
    await db.saveEntry(oats);
    expect(await db.getFoodByBarcode('999')).toBeNull();

    const [entry] = await db.getEntries('2026-03-10');
    await db.deleteEntry(entry.id);

    expect(await db.getFoodByBarcode('123')).toBeNull();
  });
});

describe('getFoods', () => {
  test('lists every Entry as a Food, last logged first, even for a past day', async () => {
    await db.saveEntry({ ...oats, name: 'Older', day: '2026-03-10' });
    jest.setSystemTime(new Date(2026, 2, 10, 12, 0, 1));
    await db.saveEntry({ ...oats, name: 'Newest', day: '2026-03-01' });

    expect(await db.getFoods()).toEqual([
      { name: 'Newest', barcode: '123', macros, calories: null, grams: 40 },
      { name: 'Older', barcode: '123', macros, calories: null, grams: 40 },
    ]);
  });
});

describe('favorites', () => {
  const oatsFood = { name: 'Oats', barcode: '123', macros, calories: null, grams: 40 };

  test('stars and unstars a Food, keeping its numbers', async () => {
    await db.setFavorite(oatsFood, true);
    expect(await db.getFavorites()).toEqual([oatsFood]);

    await db.setFavorite({ ...oatsFood, name: ' oats ' }, false);
    expect(await db.getFavorites()).toEqual([]);
  });

  test('keeps a favorite after its Entries are deleted', async () => {
    await db.saveEntry(oats);
    await db.setFavorite(oatsFood, true);
    const [entry] = await db.getEntries('2026-03-10');

    await db.deleteEntry(entry.id);

    expect(await db.getFavorites()).toEqual([oatsFood]);
  });

  test('keeps the star and the new numbers when the Food is corrected', async () => {
    await db.saveEntry(oats);
    await db.setFavorite(oatsFood, true);
    const [entry] = await db.getEntries('2026-03-10');

    await db.updateEntry(entry.id, { ...oats, name: 'Rolled oats', macros: { carbs: 30, protein: 10, fat: 5 } });

    expect(await db.getFavorites()).toEqual([{ ...oatsFood, name: 'Rolled oats', macros: { carbs: 30, protein: 10, fat: 5 } }]);
  });

  test('does not star a Food by correcting another one', async () => {
    await db.saveEntry(oats);
    const [entry] = await db.getEntries('2026-03-10');

    await db.updateEntry(entry.id, { ...oats, name: 'Rolled oats' });

    expect(await db.getFavorites()).toEqual([]);
  });

  test('refreshes the numbers when the Food is logged again', async () => {
    await db.setFavorite(oatsFood, true);

    await db.saveEntry({ ...oats, macros: { carbs: 50, protein: 10, fat: 5 } });

    expect(await db.getFavorites()).toEqual([{ ...oatsFood, macros: { carbs: 50, protein: 10, fat: 5 } }]);
  });

  test('stays on the phone: wipe clears it and nothing is queued for the account', async () => {
    await db.setFavorite(oatsFood, true);
    expect(await db.getBackupStatus()).toEqual({ waiting: 0, backedUpAt: null });

    await db.wipe();

    expect(await db.getFavorites()).toEqual([]);
  });
});

test('keeps the Daily goal, replacing it on save, across reopening', async () => {
  expect(await db.getGoal()).toBeNull();

  await db.saveGoal({ calories: 1940, carbs: 200, protein: 150, fat: 60 });
  await db.saveGoal({ calories: 1810, carbs: 180, protein: 160, fat: 50 });
  expect(await db.getGoal()).toEqual({ calories: 1810, carbs: 180, protein: 160, fat: 50 });

  launch();
  expect(await db.getGoal()).toEqual({ calories: 1810, carbs: 180, protein: 160, fat: 50 });
});

test('gets Entry days and Macros from a day on, inclusive', async () => {
  await db.saveEntry({ ...oats, day: '2026-03-09' });
  await db.saveEntry({ ...oats, day: '2026-03-08' });

  expect(await db.getEntriesSince('2026-03-09')).toEqual([{ day: '2026-03-09', macros, calories: null }]);
  expect(await db.getEntriesSince('2026-03-10')).toEqual([]);
});

test('logs a past Meal again as independent Entries on the other day', async () => {
  const yesterday = '2026-03-09';
  const today = '2026-03-10';
  const first = { ...oats, name: 'Oats', meal: 'breakfast' as const, day: yesterday };
  const second = { ...oats, name: 'Milk', barcode: null, grams: null, macros: { carbs: 5, protein: 3, fat: 2 }, meal: 'breakfast' as const, day: yesterday };
  await db.saveEntry(first);
  jest.advanceTimersByTime(1000);
  await db.saveEntry(second);
  await db.saveEntry({ ...oats, name: 'Rice', meal: 'lunch', day: yesterday });
  const before = await db.getEntries(yesterday);

  await db.copyMeal(yesterday, 'breakfast', today);

  const { day, meal, ...milk } = second;
  const { day: oatsDay, meal: oatsMeal, ...oatsFood } = first;
  expect(await db.getEntries(today)).toEqual([
    expect.objectContaining({ ...milk, meal, day: today }),
    expect.objectContaining({ ...oatsFood, meal: oatsMeal, day: today }),
  ]);

  const copies = await db.getEntries(today);
  await db.deleteEntry(copies[0].id);
  expect(await db.getEntries(yesterday)).toEqual(before);
});

test('keeps typed Calories and blank Macros through saving, editing, copying and restoring', async () => {
  const snack = { ...oats, macros: { carbs: null, protein: null, fat: 3 }, calories: 250 };
  const numbers = { macros: snack.macros, calories: 250 };
  await db.saveEntry(oats);
  const [saved] = await db.getEntries('2026-03-10');
  await db.updateEntry(saved.id, snack);
  expect(await db.getEntries('2026-03-10')).toMatchObject([numbers]);
  expect(await db.getEntriesSince('2026-03-10')).toEqual([{ day: '2026-03-10', ...numbers }]);

  await db.copyMeal('2026-03-10', 'lunch', '2026-03-11');
  expect(await db.getEntries('2026-03-11')).toMatchObject([numbers]);

  const waiting = await db.getWaiting();
  expect(waiting.changes.entries).toMatchObject([numbers, numbers]);
  await db.confirmSent(waiting.seqs);
  await db.restoreCloud({ entries: [{ ...snack, uid: 'u1', createdAt: 5 }], goal: null, savedMeals: [], weights: [] });
  expect(await db.getFoods()).toMatchObject([numbers]);

});

describe('remembering changes', () => {
  const versionThreeTables = `
    CREATE TABLE entries (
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
    CREATE TABLE goal (id INTEGER PRIMARY KEY CHECK (id = 1), carbs REAL NOT NULL, protein REAL NOT NULL, fat REAL NOT NULL);
    INSERT INTO entries VALUES (1, 'Oats', '123', 20, 10, 5, 40, 'lunch', '2026-03-09', 1000);
    INSERT INTO entries VALUES (2, 'Rice', NULL, 30, 4, 1, NULL, 'dinner', '2026-03-09', 2000);
    INSERT INTO goal VALUES (1, 200, 150, 60);
    PRAGMA user_version = 3;
  `;
  const waitingChanges = async () => (await db.getWaiting()).changes;
  const flush = async () => db.confirmSent((await db.getWaiting()).seqs);
  const uidsOf = async () => (await file.getAllAsync('SELECT uid FROM entries ORDER BY id')).map((r: any) => r.uid as string);

  async function seedThree(sql = versionThreeTables) {
    file = openTestDb();
    await file.execAsync(sql);
    launch();
  }

  test('upgrades version 3 keeping Entries, with a uid each and everything waiting, once', async () => {
    await seedThree();

    const entries = await db.getEntries('2026-03-09');
    expect(entries.map((e) => ({ id: e.id, name: e.name }))).toEqual([{ id: 2, name: 'Rice' }, { id: 1, name: 'Oats' }]);
    expect(await db.getBackupStatus()).toEqual({ waiting: 3, backedUpAt: null });
    const uids = await uidsOf();
    expect(new Set(uids).size).toBe(2);
    expect(await file.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 11 });

    launch();
    expect(await uidsOf()).toEqual(uids);
    expect(await db.getBackupStatus()).toEqual({ waiting: 3, backedUpAt: null });
  });

  test('upgrades version 4 without queueing again, and later changes still queue', async () => {
    await seedThree(`
      ${versionThreeTables}
      ALTER TABLE entries ADD COLUMN uid TEXT;
      UPDATE entries SET uid = 'u' || id;
      CREATE UNIQUE INDEX entries_uid ON entries (uid);
      CREATE TABLE waiting (seq INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT NOT NULL UNIQUE);
      CREATE TABLE backup_state (id INTEGER PRIMARY KEY CHECK (id = 1), backed_up_at INTEGER NOT NULL);
      CREATE TRIGGER entries_inserted AFTER INSERT ON entries BEGIN INSERT OR REPLACE INTO waiting (uid) VALUES (NEW.uid); END;
      CREATE TRIGGER entries_updated AFTER UPDATE ON entries BEGIN INSERT OR REPLACE INTO waiting (uid) VALUES (NEW.uid); END;
      CREATE TRIGGER entries_deleted AFTER DELETE ON entries BEGIN INSERT OR REPLACE INTO waiting (uid) VALUES (OLD.uid); END;
      PRAGMA user_version = 4;
    `);

    expect(await db.getEntries('2026-03-09')).toEqual([
      { id: 2, name: 'Rice', barcode: null, calories: null, macros: { carbs: 30, protein: 4, fat: 1 }, grams: null, meal: 'dinner', day: '2026-03-09' },
      { id: 1, name: 'Oats', barcode: '123', calories: null, macros: { carbs: 20, protein: 10, fat: 5 }, grams: 40, meal: 'lunch', day: '2026-03-09' },
    ]);
    expect(await uidsOf()).toEqual(['u1', 'u2']);
    expect(await db.getBackupStatus()).toEqual({ waiting: 0, backedUpAt: null });

    await db.updateEntry(1, oats);
    await db.deleteEntry(2);
    expect(await waitingChanges()).toMatchObject({ entries: [{ uid: 'u1' }], deleted: ['u2'] });
  });

  test('leaves version 3 when the upgrade fails', async () => {
    await seedThree(versionThreeTables + 'CREATE TABLE waiting (x);');

    await expect(db.getLoggedDays()).rejects.toThrow();

    expect(await file.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 3 });
    const columns = await file.getAllAsync("SELECT name FROM pragma_table_info('entries')");
    expect(columns.map((c: any) => c.name)).not.toContain('uid');
    expect(await file.getAllAsync('SELECT id FROM entries ORDER BY id')).toEqual([{ id: 1 }, { id: 2 }]);
  });

  test('reaches version 11 from versions 0 and 2', async () => {
    await db.getLoggedDays();
    expect(await file.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 11 });

    await seedThree(versionTwoTables);
    await file.execAsync(`
      INSERT INTO foods VALUES (1, '123', 'Oats', 60, 13, 7, ${lateOnNine});
      INSERT INTO entries (food_id, grams, meal, created_at) VALUES (1, 40, 'lunch', ${lateOnNine});
    `);
    launch();
    expect(await db.getBackupStatus()).toEqual({ waiting: 2, backedUpAt: null });
    expect(await file.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 11 });
  });

  test('a saved then edited Entry is one change with the latest values', async () => {
    await db.saveEntry(oats);
    const [saved] = await db.getEntries('2026-03-10');
    await db.updateEntry(saved.id, { name: 'Rolled oats', barcode: '123', macros, calories: null, grams: 60, meal: 'dinner' });

    const { seqs, changes } = await db.getWaiting();
    expect(seqs).toHaveLength(1);
    expect(changes.deleted).toEqual([]);
    expect(changes.goal).toBeUndefined();
    expect(changes.entries).toEqual([
      { uid: (await uidsOf())[0], name: 'Rolled oats', barcode: '123', macros, calories: null, grams: 60, meal: 'dinner', day: '2026-03-10', createdAt: Date.now() },
    ]);
  });

  test('a deleted Entry waits as a delete', async () => {
    await db.saveEntry(oats);
    await flush();
    const [uid] = await uidsOf();
    const [saved] = await db.getEntries('2026-03-10');

    await db.deleteEntry(saved.id);

    expect(await waitingChanges()).toMatchObject({ entries: [], deleted: [uid] });
  });

  test('copyMeal gives each copy its own uid and queues them', async () => {
    await db.saveEntry(oats);
    await db.saveEntry({ ...oats, name: 'Banana' });
    await flush();

    await db.copyMeal('2026-03-10', 'lunch', '2026-03-11');

    const { entries } = await waitingChanges();
    expect(entries.map((e) => e.day)).toEqual(['2026-03-11', '2026-03-11']);
    expect(new Set(await uidsOf()).size).toBe(4);
  });

  test('saveGoal waits as a goal change, edits included', async () => {
    await db.saveGoal({ calories: 39, carbs: 1, protein: 2, fat: 3 });
    await flush();
    await db.saveGoal({ calories: 90, carbs: 4, protein: 5, fat: 6 });

    expect(await waitingChanges()).toMatchObject({ entries: [], deleted: [], goal: { calories: 90, carbs: 4, protein: 5, fat: 6 } });
  });

  test('an edit after getWaiting survives confirmSent with the old seqs', async () => {
    await db.saveEntry(oats);
    const [saved] = await db.getEntries('2026-03-10');
    const first = await db.getWaiting();
    await db.updateEntry(saved.id, { name: 'Edited', barcode: null, macros, calories: null, grams: 40, meal: 'lunch' });

    await db.confirmSent(first.seqs);

    expect(await db.getBackupStatus()).toMatchObject({ waiting: 1, backedUpAt: Date.now() });
    expect((await waitingChanges()).entries.map((e) => e.name)).toEqual(['Edited']);
  });

  test('a delete after getWaiting survives confirmSent with the old seqs', async () => {
    await db.saveEntry(oats);
    const [saved] = await db.getEntries('2026-03-10');
    const first = await db.getWaiting();
    await db.deleteEntry(saved.id);

    await db.confirmSent(first.seqs);

    expect(await db.getBackupStatus()).toMatchObject({ waiting: 1 });
    expect((await waitingChanges()).deleted).toHaveLength(1);
  });

  test('restoreCloud keeps uids and order, leaves nothing waiting and notes the time', async () => {
    const cloud = [
      { ...oats, name: 'B', uid: 'u2', createdAt: 20 },
      { ...oats, name: 'A', uid: 'u1', createdAt: 10 },
    ];

    await db.restoreCloud({ entries: cloud, goal: caloriesGoal, savedMeals: [], weights: [] });

    expect(await uidsOf()).toEqual(['u2', 'u1']);
    expect(await db.getGoal()).toEqual(caloriesGoal);
    expect(await db.getBackupStatus()).toEqual({ waiting: 0, backedUpAt: Date.now() });
  });

  test('restoreCloud throws and changes nothing while a change is waiting', async () => {
    await db.saveEntry(oats);

    await expect(db.restoreCloud({ entries: [], goal: null, savedMeals: [], weights: [] })).rejects.toThrow();

    expect(await db.getEntries('2026-03-10')).toHaveLength(1);
    expect(await db.getBackupStatus()).toEqual({ waiting: 1, backedUpAt: null });
  });

  test('hands over 40 changes at a time, oldest first', async () => {
    for (let i = 0; i < 41; i++) await db.saveEntry({ ...oats, name: `Food ${i}` });

    const first = await db.getWaiting();

    expect(first.seqs).toHaveLength(40);
    expect(first.changes.entries[0].name).toBe('Food 0');
  });

  describe('overlapping calls', () => {
    const cloudEntry = { ...oats, uid: 'u1', createdAt: 5 };
    const names = async () => (await file.getAllAsync('SELECT name FROM entries ORDER BY id')).map((r: any) => r.name as string);

    async function logThree() {
      for (const name of ['a', 'b', 'c']) await db.saveEntry({ ...oats, name });
      await flush();
    }

    test('getWaiting during restoreCloud does not report Entries as deleted', async () => {
      await logThree();
      const restore = db.restoreCloud({ entries: ['a', 'b', 'c'].map((name, i) => ({ ...oats, name, uid: `u${i}`, createdAt: i })), goal: null, savedMeals: [], weights: [] });
      for (let i = 0; i < 3; i++) await Promise.resolve();
      const waiting = db.getWaiting();
      await restore;

      expect((await waiting).changes.deleted).toEqual([]);
    });

    test('confirmSent during restoreCloud leaves the restored log whole', async () => {
      await logThree();
      const restore = db.restoreCloud({ entries: ['x', 'y', 'z'].map((name, i) => ({ ...oats, name, uid: `u${i}`, createdAt: i })), goal: null, savedMeals: [], weights: [] });
      const confirm = db.confirmSent([]);
      await Promise.all([restore, confirm]);

      expect(await names()).toEqual(['x', 'y', 'z']);
    });

    test('saveEntry during restoreCloud stays waiting', async () => {
      await logThree();
      const restore = db.restoreCloud({ entries: [cloudEntry], goal: null, savedMeals: [], weights: [] });
      const save = db.saveEntry({ ...oats, name: 'late' });
      await Promise.all([restore, save]);

      expect(await db.getBackupStatus()).toMatchObject({ waiting: 1 });
      expect((await waitingChanges()).entries.map((e) => e.name)).toEqual(['late']);
    });

    test('a failed call does not block the next one', async () => {
      await expect(db.restoreCloud({ entries: [{ ...oats, name: null as unknown as string, uid: 'u1', createdAt: 5 }], goal: null, savedMeals: [], weights: [] })).rejects.toThrow();

      await db.saveEntry(oats);

      expect(await names()).toEqual(['Oats']);
    });
  });
});

describe('accounts', () => {
  test('resetWaiting queues every Entry and the goal, or nothing', async () => {
    await db.saveEntry(oats);
    await db.saveEntry({ ...oats, name: 'Milk' });
    await db.saveGoal(caloriesGoal);
    await db.confirmSent((await db.getWaiting()).seqs);
    const [milk] = await db.getEntries('2026-03-10');
    await db.deleteEntry(milk.id);

    await db.resetWaiting(true);
    const { changes } = await db.getWaiting();
    expect(changes).toMatchObject({ entries: [{ name: 'Oats' }], deleted: [], goal: caloriesGoal });
    expect(await db.getBackupStatus()).toEqual({ waiting: 2, backedUpAt: null });

    await db.resetWaiting(false);
    expect(await db.getBackupStatus()).toEqual({ waiting: 0, backedUpAt: null });
  });

  test('mergeCloud keeps phone Entries, adds the account ones once, and queues only the phone ones', async () => {
    await db.saveEntry(oats);
    await db.saveGoal(caloriesGoal);
        const cloud = [
      { ...oats, name: 'Cloud Milk', uid: 'c1', createdAt: 10 },
      { ...oats, name: 'Cloud Rice', uid: 'c2', createdAt: 20 },
    ];
    const accountGoal = { calories: 2000, carbs: null, protein: null, fat: null };

    await db.mergeCloud({ entries: cloud, goal: accountGoal, savedMeals: [], weights: [] });
    await db.mergeCloud({ entries: cloud, goal: accountGoal, savedMeals: [], weights: [] });

    const names = (await db.getEntries('2026-03-10')).map((entry) => entry.name).sort();
    expect(names).toEqual(['Cloud Milk', 'Cloud Rice', 'Oats']);
    expect(await db.getGoal()).toEqual(caloriesGoal);
    const { changes } = await db.getWaiting();
    expect(changes.entries.map((entry) => entry.name)).toEqual(['Oats']);
    expect(changes.goal).toEqual(caloriesGoal);
  });

  test('mergeCloud takes the account goal when the phone has none, and queues nothing for it', async () => {
    const accountGoal = { calories: 2000, carbs: null, protein: null, fat: null };

    await db.mergeCloud({ entries: [], goal: accountGoal, savedMeals: [], weights: [] });

    expect(await db.getGoal()).toEqual(accountGoal);
    expect(await db.getBackupStatus()).toEqual({ waiting: 0, backedUpAt: null });
  });

  test('wipe leaves nothing on the phone and nothing waiting', async () => {
    await db.saveEntry(oats);
    await db.saveGoal(caloriesGoal);
    await db.saveWeight('2026-03-10', 70.5);

    await db.wipe();

    expect(await db.getEntries('2026-03-10')).toEqual([]);
    expect(await db.getGoal()).toBeNull();
    expect(await db.getLatestWeight()).toBeNull();
    expect(await db.getBackupStatus()).toEqual({ waiting: 0, backedUpAt: null });
  });

  describe('weights', () => {
    const weightUids = async () => (await file.getAllAsync('SELECT uid FROM weights ORDER BY day')).map((row: any) => row.uid);

    test('there is no weight until one is saved', async () => {
      expect(await db.getLatestWeight()).toBeNull();
      expect(await db.getWeight('2026-03-10')).toBeNull();
    });

    test('saving a weight again for the same day replaces it and keeps its uid', async () => {
      await db.saveWeight('2026-03-10', 70.5);
      const [uid] = await weightUids();
      await db.saveWeight('2026-03-10', 69.8);

      expect(await db.getWeight('2026-03-10')).toEqual({ day: '2026-03-10', kg: 69.8 });
      expect(await weightUids()).toEqual([uid]);
      expect(uid).toMatch(/^[0-9a-f]{32}$/);
    });

    test('the latest weight is the one on the newest day, not the last saved', async () => {
      await db.saveWeight('2026-03-10', 70);
      await db.saveWeight('2026-03-05', 72);

      expect(await db.getLatestWeight()).toEqual({ day: '2026-03-10', kg: 70 });
    });

    test('rounds to one decimal', async () => {
      await db.saveWeight('2026-03-10', 70.46);

      expect(await db.getWeight('2026-03-10')).toEqual({ day: '2026-03-10', kg: 70.5 });
    });

    test('deleting a weight removes only that day', async () => {
      await db.saveWeight('2026-03-10', 70);
      await db.saveWeight('2026-03-09', 71);

      await db.deleteWeight('2026-03-10');

      expect(await db.getWeight('2026-03-10')).toBeNull();
      expect(await db.getLatestWeight()).toEqual({ day: '2026-03-09', kg: 71 });
    });

    describe('in the account', () => {
      test('a new weight waits with its uid, day and kg, then nothing waits', async () => {
        await db.saveWeight('2026-03-10', 70.5);
        const [uid] = await weightUids();

        const { seqs, changes } = await db.getWaiting();

        expect(changes.weights).toEqual([{ uid, day: '2026-03-10', kg: 70.5 }]);
        expect(changes.deletedWeights).toEqual([]);
        await db.confirmSent(seqs);
        expect(await db.getBackupStatus()).toMatchObject({ waiting: 0 });
      });

      test('changing the weight of a day queues it again with the new kg', async () => {
        await db.saveWeight('2026-03-10', 70.5);
        await db.confirmSent((await db.getWaiting()).seqs);

        await db.saveWeight('2026-03-10', 69.8);

        expect((await db.getWaiting()).changes.weights).toMatchObject([{ day: '2026-03-10', kg: 69.8 }]);
      });

      test('a deleted weight waits as a delete and its upload is replaced', async () => {
        await db.saveWeight('2026-03-10', 70.5);
        const [uid] = await weightUids();

        await db.deleteWeight('2026-03-10');

        const { changes } = await db.getWaiting();
        expect(changes.weights).toEqual([]);
        expect(changes.deletedWeights).toEqual([uid]);
      });

      test('resetWaiting queues weights too', async () => {
        await db.saveWeight('2026-03-10', 70.5);
        await db.confirmSent((await db.getWaiting()).seqs);

        await db.resetWaiting(true);

        expect((await db.getWaiting()).changes.weights).toMatchObject([{ day: '2026-03-10', kg: 70.5 }]);
      });

      test('mergeCloud keeps the phone weight for a day, adds the other days once, and queues only the phone ones', async () => {
        await db.saveWeight('2026-03-10', 70.5);
        const log = {
          entries: [],
          goal: null,
          savedMeals: [],
          weights: [
            { uid: 'c1', day: '2026-03-10', kg: 80 },
            { uid: 'c2', day: '2026-03-09', kg: 71 },
          ],
        };

        await db.mergeCloud(log);
        await db.mergeCloud(log);

        expect(await db.getWeights()).toEqual([
          { day: '2026-03-09', kg: 71 },
          { day: '2026-03-10', kg: 70.5 },
        ]);
        expect((await db.getWaiting()).changes.weights).toMatchObject([{ day: '2026-03-10', kg: 70.5 }]);
      });

      test('restoreCloud replaces weights and leaves nothing waiting', async () => {
        await db.saveWeight('2026-03-10', 70.5);
        await db.confirmSent((await db.getWaiting()).seqs);

        await db.restoreCloud({ entries: [], goal: null, savedMeals: [], weights: [{ uid: 'c1', day: '2026-03-09', kg: 71 }] });

        expect(await db.getWeights()).toEqual([{ day: '2026-03-09', kg: 71 }]);
        expect(await weightUids()).toEqual(['c1']);
        expect(await db.getBackupStatus()).toMatchObject({ waiting: 0 });
      });

      test('upgrading from version 10 queues the weights already on the phone, once', async () => {
        await db.saveWeight('2026-03-10', 70.5);
        await file.execAsync('DROP TRIGGER weights_inserted; DROP TRIGGER weights_changed; DROP TRIGGER weights_deleted; DELETE FROM waiting; PRAGMA user_version = 10;');

        launch();

        expect((await db.getWaiting()).changes.weights).toMatchObject([{ day: '2026-03-10', kg: 70.5 }]);
        expect(await file.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 11 });
      });
    });
  });
});

describe('Saved meals', () => {
  const milk = { ...oats, name: 'Milk', barcode: null, grams: 200, macros: { carbs: 10, protein: 7, fat: 4 }, calories: 90 };
  const today = '2026-03-10';

  async function saveUsualLunch() {
    await db.saveEntry(oats);
    await db.saveEntry(milk);
    await db.saveEntry({ ...oats, name: 'Toast', meal: 'dinner' });
    await db.saveSavedMeal('Usual lunch', today, 'lunch');
  }

  test('saves the Foods of one Meal and day under a name', async () => {
    await saveUsualLunch();

    const [saved] = await db.getSavedMeals();
    expect(saved.name).toBe('Usual lunch');
    expect(saved.foods).toEqual([
      { name: 'Oats', barcode: '123', macros, calories: null, grams: 40 },
      { name: 'Milk', barcode: null, macros: milk.macros, calories: 90, grams: 200 },
    ]);
  });

  test('rejects a duplicate name and a Meal with no Entries', async () => {
    await saveUsualLunch();

    await expect(db.saveSavedMeal('Usual lunch', today, 'dinner')).rejects.toThrow();
    await expect(db.saveSavedMeal('usual lunch ', today, 'dinner')).rejects.toThrow();
    await expect(db.saveSavedMeal('Empty', today, 'breakfast')).rejects.toThrow();
    await expect(db.saveSavedMeal('  ', today, 'lunch')).rejects.toThrow();
    expect(await db.getSavedMeals()).toHaveLength(1);
  });

  test('logs independent Entries for the chosen Meal and day', async () => {
    await saveUsualLunch();
    const [saved] = await db.getSavedMeals();

    await db.logSavedMeal(saved.id, 'breakfast', '2026-03-12');

    const logged = await db.getEntries('2026-03-12');
    expect(logged.map((e) => ({ name: e.name, meal: e.meal, grams: e.grams, calories: e.calories }))).toEqual([
      { name: 'Milk', meal: 'breakfast', grams: 200, calories: 90 },
      { name: 'Oats', meal: 'breakfast', grams: 40, calories: null },
    ]);
    const entryUids = (await file.getAllAsync('SELECT uid FROM entries')).map((r: any) => r.uid);
    expect(new Set(entryUids).size).toBe(5);

    await db.deleteEntry(logged[0].id);
    expect((await db.getSavedMeals())[0].foods).toHaveLength(2);
    expect(await db.getEntries('2026-03-12')).toHaveLength(1);
  });

  test('logs what it saved after the Food is corrected or its Entries deleted', async () => {
    await saveUsualLunch();
    const [saved] = await db.getSavedMeals();
    const [first] = await db.getEntries(today);
    await db.updateEntry(first.id, { name: 'Corrected', barcode: null, macros, calories: 1, grams: 1, meal: 'lunch' });
    for (const entry of await db.getEntries(today)) await db.deleteEntry(entry.id);

    await db.logSavedMeal(saved.id, 'lunch', '2026-03-11');

    expect((await db.getEntries('2026-03-11')).map((e) => e.name).sort()).toEqual(['Milk', 'Oats']);
  });

  test('a failed log adds nothing', async () => {
    await saveUsualLunch();
    const [saved] = await db.getSavedMeals();
    await file.execAsync("CREATE TRIGGER no_milk BEFORE INSERT ON entries WHEN NEW.name = 'Milk' AND NEW.day = '2026-03-12' BEGIN SELECT RAISE(ABORT, 'no milk'); END");

    await expect(db.logSavedMeal(saved.id, 'lunch', '2026-03-12')).rejects.toThrow('no milk');
    await expect(db.logSavedMeal(999, 'lunch', '2026-03-13')).rejects.toThrow();

    expect(await db.getEntries('2026-03-12')).toEqual([]);
    expect(await db.getEntries('2026-03-13')).toEqual([]);
  });

  test('deleting one leaves every Entry and frees the name', async () => {
    await saveUsualLunch();
    const [saved] = await db.getSavedMeals();
    await db.logSavedMeal(saved.id, 'lunch', '2026-03-11');

    await db.deleteSavedMeal(saved.id);

    expect(await db.getSavedMeals()).toEqual([]);
    expect(await db.getEntries(today)).toHaveLength(3);
    expect(await db.getEntries('2026-03-11')).toHaveLength(2);
    await db.saveSavedMeal('Usual lunch', today, 'lunch');
    expect(await db.getSavedMeals()).toHaveLength(1);
  });

  test('renames a Saved meal, keeping names unique', async () => {
    await saveUsualLunch();
    await db.saveEntry({ ...oats, meal: 'snacks' });
    await db.saveSavedMeal('Snack', today, 'snacks');
    const [snack, lunch] = await db.getSavedMeals();

    await db.renameSavedMeal(lunch.id, '  Work lunch ');
    await db.renameSavedMeal(lunch.id, 'WORK LUNCH');

    expect((await db.getSavedMeals()).map((s) => s.name)).toEqual(['Snack', 'WORK LUNCH']);
    await expect(db.renameSavedMeal(lunch.id, 'snack ')).rejects.toThrow();
    await expect(db.renameSavedMeal(lunch.id, '  ')).rejects.toThrow();
    expect((await db.getSavedMeals()).map((s) => s.name)).toEqual(['Snack', 'WORK LUNCH']);
    expect(snack.foods).toHaveLength(1);
  });

  test('removes one Food and leaves logged Entries alone', async () => {
    await saveUsualLunch();
    const [saved] = await db.getSavedMeals();
    await db.logSavedMeal(saved.id, 'lunch', '2026-03-11');

    await db.removeSavedMealFood(saved.id, 0);

    const [after] = await db.getSavedMeals();
    expect(after.foods.map((f) => f.name)).toEqual(['Milk']);
    expect(await db.getEntries('2026-03-11')).toHaveLength(2);
    expect(await db.getEntries(today)).toHaveLength(3);
  });

  test('removing the last Food deletes the Saved meal', async () => {
    await saveUsualLunch();
    const [saved] = await db.getSavedMeals();

    await db.removeSavedMealFood(saved.id, 0);
    await db.removeSavedMealFood(saved.id, 0);

    expect(await db.getSavedMeals()).toEqual([]);
    expect(await file.getAllAsync('SELECT 1 FROM saved_meal_items')).toEqual([]);
    expect(await db.getEntries(today)).toHaveLength(3);
  });

  test('gives each Saved meal and item a uid, and wipe clears them', async () => {
    await saveUsualLunch();
    const uids = [
      ...(await file.getAllAsync('SELECT uid FROM saved_meals')),
      ...(await file.getAllAsync('SELECT uid FROM saved_meal_items')),
    ].map((row: any) => row.uid);
    expect(new Set(uids).size).toBe(3);
    expect(uids.every((uid) => /^[0-9a-f]{32}$/.test(uid))).toBe(true);

    await db.wipe();

    expect(await db.getSavedMeals()).toEqual([]);
    expect(await file.getAllAsync('SELECT 1 FROM saved_meal_items')).toEqual([]);
  });

  describe('in the account', () => {
    const itemUids = async () => (await file.getAllAsync('SELECT uid FROM saved_meal_items ORDER BY id')).map((row: any) => row.uid as string);
    const cloudMeal = (uid: string, name: string) => ({
      uid,
      name,
      createdAt: 5,
      items: [{ uid: `${uid}-item`, name: 'Rice', barcode: null, calories: null, macros, grams: 100 as number | null }],
    });

    test('a new Saved meal waits with its items, then nothing waits', async () => {
      await saveUsualLunch();
      await db.confirmSent((await db.getWaiting()).seqs);
      await db.saveSavedMeal('Second', today, 'lunch');

      const { changes } = await db.getWaiting();

      expect(changes.entries).toEqual([]);
      expect(changes.savedMeals).toMatchObject([{ name: 'Second', items: [{ name: 'Oats', barcode: '123', grams: 40 }, { name: 'Milk', calories: 90 }] }]);
      expect(changes.savedMeals[0].uid).toMatch(/^[0-9a-f]{32}$/);
      expect(changes.savedMeals[0].items[0].uid).toMatch(/^[0-9a-f]{32}$/);
      expect(changes.deletedSavedMeals).toEqual([]);
    });

    test('renaming a Saved meal queues it again with the new name', async () => {
      await saveUsualLunch();
      await db.confirmSent((await db.getWaiting()).seqs);
      const [saved] = await db.getSavedMeals();

      await db.renameSavedMeal(saved.id, 'Work lunch');

      const { changes } = await db.getWaiting();
      expect(changes.savedMeals).toMatchObject([{ name: 'Work lunch', items: [{ name: 'Oats' }, { name: 'Milk' }] }]);
    });

    test('removing one Food queues the Saved meal again without it', async () => {
      await saveUsualLunch();
      await db.confirmSent((await db.getWaiting()).seqs);
      const [saved] = await db.getSavedMeals();

      await db.removeSavedMealFood(saved.id, 0);

      const { changes } = await db.getWaiting();
      expect(changes.savedMeals).toMatchObject([{ name: saved.name, items: [{ name: 'Milk' }] }]);
      expect(changes.deletedSavedMeals).toEqual([]);
    });

    test('a deleted Saved meal waits as a delete and its upload is replaced', async () => {
      await saveUsualLunch();
      const [uid] = (await file.getAllAsync('SELECT uid FROM saved_meals')).map((row: any) => row.uid as string);
      const [saved] = await db.getSavedMeals();

      await db.deleteSavedMeal(saved.id);

      const { changes } = await db.getWaiting();
      expect(changes.savedMeals).toEqual([]);
      expect(changes.deletedSavedMeals).toEqual([uid]);
    });

    test('resetWaiting queues Saved meals too', async () => {
      await saveUsualLunch();
      await db.confirmSent((await db.getWaiting()).seqs);

      await db.resetWaiting(true);

      expect((await db.getWaiting()).changes.savedMeals).toMatchObject([{ name: 'Usual lunch' }]);
    });

    test('mergeCloud adds account Saved meals once, keeps the phone ones, and queues only the phone ones', async () => {
      await saveUsualLunch();
      const log = { entries: [], goal: null, savedMeals: [cloudMeal('c1', 'Cloud rice')], weights: [] };

      await db.mergeCloud(log);
      await db.mergeCloud(log);

      expect((await db.getSavedMeals()).map((meal) => meal.name)).toEqual(['Cloud rice', 'Usual lunch']);
      expect(await itemUids()).toContain('c1-item');
      expect(await itemUids()).toHaveLength(3);
      expect((await db.getWaiting()).changes.savedMeals.map((meal) => meal.name)).toEqual(['Usual lunch']);
    });

    test('mergeCloud does not duplicate a Saved meal the phone already has by uid', async () => {
      await saveUsualLunch();
      const [uid] = (await file.getAllAsync('SELECT uid FROM saved_meals')).map((row: any) => row.uid as string);

      await db.mergeCloud({ entries: [], goal: null, savedMeals: [cloudMeal(uid, 'Renamed')], weights: [] });

      expect((await db.getSavedMeals()).map((meal) => meal.name)).toEqual(['Usual lunch']);
      expect(await itemUids()).toHaveLength(2);
    });

    test('restoreCloud replaces Saved meals and leaves nothing waiting', async () => {
      await db.restoreCloud({ entries: [], goal: null, savedMeals: [cloudMeal('c1', 'Cloud rice')], weights: [] });

      expect((await db.getSavedMeals()).map((meal) => meal.name)).toEqual(['Cloud rice']);
      expect(await db.getBackupStatus()).toMatchObject({ waiting: 0 });
    });

    test('wipe leaves no Saved meal waiting', async () => {
      await saveUsualLunch();

      await db.wipe();

      expect(await db.getBackupStatus()).toEqual({ waiting: 0, backedUpAt: null });
    });

    test('upgrading from version 9 queues the Saved meals already on the phone, once', async () => {
      await saveUsualLunch();
      await file.execAsync('DROP TRIGGER saved_meals_inserted; DROP TRIGGER saved_meals_deleted; DROP TRIGGER saved_meals_renamed; DROP TRIGGER saved_meal_items_removed; DROP TRIGGER weights_inserted; DROP TRIGGER weights_changed; DROP TRIGGER weights_deleted; DELETE FROM waiting; PRAGMA user_version = 9;');

      launch();

      expect((await db.getWaiting()).changes.savedMeals).toMatchObject([{ name: 'Usual lunch' }]);
      expect(await file.getFirstAsync('PRAGMA user_version')).toEqual({ user_version: 11 });
    });
  });
});
