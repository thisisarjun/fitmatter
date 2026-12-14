import { openTestDb } from './testDb';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

const macros = { carbs: 20, protein: 10, fat: 5 };
const oats = { name: 'Oats', barcode: null, macros, calories: null, grams: 40 as number | null, meal: 'lunch' as const, day: '2026-03-10' };
const original = { fetch: global.fetch, url: process.env.EXPO_PUBLIC_BACKEND_URL };
let db: typeof import('./db');
let syncModule: typeof import('./sync');

function reply(status: number, body: unknown = null, json: () => Promise<unknown> = async () => body) {
  return { status, json } as unknown as Response;
}

function mockFetch(handler: (url: string, init: RequestInit) => Promise<Response>) {
  const mock = jest.fn((url: string, init: RequestInit) => handler(url, init));
  global.fetch = mock as unknown as typeof fetch;
  return mock;
}

function rejectOnAbort(signal: AbortSignal | null | undefined): Promise<never> {
  return new Promise((_, reject) => {
    if (signal?.aborted) reject(new Error('aborted'));
    signal?.addEventListener('abort', () => reject(new Error('aborted')));
  });
}

const cloudEntry = { uid: 'abc', ...oats, createdAt: 1000 };

beforeEach(() => {
  jest.resetModules();
  const open = require('expo-sqlite').openDatabaseAsync;
  open.mockReset().mockResolvedValue(openTestDb());
  db = require('./db');
  syncModule = require('./sync');
  process.env.EXPO_PUBLIC_BACKEND_URL = 'https://backend.example.com';
  require('expo-secure-store').setItemAsync('session-token', 'secret');
});

afterEach(() => {
  jest.useRealTimers();
  global.fetch = original.fetch;
  process.env.EXPO_PUBLIC_BACKEND_URL = original.url;
});

describe('sync', () => {
  it('is done without a request when nothing is waiting', async () => {
    const mock = mockFetch(async () => reply(204));
    expect(await syncModule.sync()).toBe('done');
    expect(mock).not.toHaveBeenCalled();
  });

  it('sends 41 waiting changes in two requests, then nothing waits', async () => {
    for (let i = 0; i < 41; i++) await db.saveEntry(oats);
    const mock = mockFetch(async () => reply(204));
    expect(await syncModule.sync()).toBe('done');
    expect(mock).toHaveBeenCalledTimes(2);
    expect(mock.mock.calls[0][0]).toBe('https://backend.example.com/changes');
    expect(await db.getBackupStatus()).toMatchObject({ waiting: 0 });
  });

  it.each([
    ['a 500', () => reply(500)],
    ['a 200', () => reply(200)],
    ['no connection', () => Promise.reject(new Error('offline'))],
  ])('fails on %s, keeps the change waiting, and succeeds next time', async (_name, answer) => {
    await db.saveEntry(oats);
    mockFetch(async () => answer());
    expect(await syncModule.sync()).toBe('failed');
    expect(await db.getBackupStatus()).toMatchObject({ waiting: 1 });
    mockFetch(async () => reply(204));
    expect(await syncModule.sync()).toBe('done');
    expect(await db.getBackupStatus()).toMatchObject({ waiting: 0 });
  });

  it('is not-set-up on a 401', async () => {
    await db.saveEntry(oats);
    mockFetch(async () => reply(401));
    expect(await syncModule.sync()).toBe('not-set-up');
    expect(await db.getBackupStatus()).toMatchObject({ waiting: 1 });
  });

  it('is not-set-up when the variables are missing', async () => {
    await db.saveEntry(oats);
    delete process.env.EXPO_PUBLIC_BACKEND_URL;
    const mock = mockFetch(async () => reply(204));
    expect(await syncModule.sync()).toBe('not-set-up');
    expect(mock).not.toHaveBeenCalled();
  });

  it('is failed when the database throws', async () => {
    jest.spyOn(db, 'getWaiting').mockRejectedValueOnce(new Error('broken'));
    expect(await syncModule.sync()).toBe('failed');
  });

  it('sends an Entry edited during the request again in the same sync', async () => {
    await db.saveEntry(oats);
    const [saved] = await db.getEntries(oats.day);
    let calls = 0;
    const mock = mockFetch(async () => {
      calls += 1;
      if (calls === 1) await db.updateEntry(saved.id, { ...oats, name: 'Porridge' });
      return reply(204);
    });
    expect(await syncModule.sync()).toBe('done');
    expect(mock).toHaveBeenCalledTimes(2);
    expect(JSON.parse(mock.mock.calls[1][1].body as string).entries[0]).toMatchObject({ name: 'Porridge' });
    expect(await db.getBackupStatus()).toMatchObject({ waiting: 0 });
  });

  it('shares one upload between calls made at once', async () => {
    await db.saveEntry(oats);
    const mock = mockFetch(async () => reply(204));
    const [first, second] = await Promise.all([syncModule.sync(), syncModule.sync()]);
    expect([first, second]).toEqual(['done', 'done']);
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it('starts fresh after a run ends', async () => {
    await db.saveEntry(oats);
    mockFetch(async () => reply(500));
    expect(await syncModule.sync()).toBe('failed');
    const mock = mockFetch(async () => reply(204));
    expect(await syncModule.sync()).toBe('done');
    expect(mock).toHaveBeenCalledTimes(1);
  });

  it('gives up on a request after 30 seconds', async () => {
    jest.useFakeTimers();
    await db.saveEntry(oats);
    mockFetch((_url, init) => rejectOnAbort(init.signal));
    const result = syncModule.sync();
    await jest.advanceTimersByTimeAsync(30000);
    expect(await result).toBe('failed');
    expect(await db.getBackupStatus()).toMatchObject({ waiting: 1 });
  });

  it('remembers the last result and tells listeners at start and end', async () => {
    expect(syncModule.lastResult()).toBeNull();
    const listener = jest.fn();
    const stop = syncModule.onSync(listener);
    mockFetch(async () => reply(204));
    await syncModule.sync();
    expect(syncModule.lastResult()).toBe('done');
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
    await syncModule.sync();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('survives a throwing listener', async () => {
    syncModule.onSync(() => {
      throw new Error('bad listener');
    });
    const other = jest.fn();
    syncModule.onSync(other);
    mockFetch(async () => reply(204));
    expect(await syncModule.sync()).toBe('done');
    expect(other).toHaveBeenCalledTimes(2);
  });
});

describe('Saved meals', () => {
  it('uploads a Saved meal with its items and a delete, then nothing waits', async () => {
    await db.saveEntry(oats);
    await db.saveSavedMeal('Usual lunch', oats.day, oats.meal);
    await db.saveSavedMeal('Other', oats.day, oats.meal);
    const other = (await db.getSavedMeals()).find((meal) => meal.name === 'Other')!;
    await db.deleteSavedMeal(other.id);
    const mock = mockFetch(async () => reply(204));

    expect(await syncModule.sync()).toBe('done');

    const body = JSON.parse(mock.mock.calls[0][1].body as string);
    expect(body.savedMeals).toMatchObject([{ name: 'Usual lunch', items: [{ name: 'Oats', grams: 40 }] }]);
    expect(body.deletedSavedMeals).toHaveLength(1);
    expect(await db.getBackupStatus()).toMatchObject({ waiting: 0 });
  });

  it('keeps a Saved meal waiting when the upload fails', async () => {
    await db.saveEntry(oats);
    await db.saveSavedMeal('Usual lunch', oats.day, oats.meal);
    mockFetch(async () => reply(500));

    expect(await syncModule.sync()).toBe('failed');

    expect((await db.getWaiting()).changes.savedMeals).toMatchObject([{ name: 'Usual lunch' }]);
  });

  it('reads Saved meals from the log, and an old log without them', async () => {
    const savedMeals = [{ uid: 'm1', name: 'Usual', createdAt: 5, items: [{ uid: 'i1', name: 'Rice', barcode: null, calories: null, macros: oats.macros, grams: 100 }] }];
    mockFetch(async () => reply(200, { entries: [], goal: null, savedMeals }));
    expect(await syncModule.downloadLog()).toEqual({ entries: [], goal: null, savedMeals, weights: [] });

    mockFetch(async () => reply(200, { entries: [], goal: null }));
    expect(await syncModule.downloadLog()).toEqual({ entries: [], goal: null, savedMeals: [], weights: [] });
  });
});

describe('weights', () => {
  it('uploads a weight and a delete, then nothing waits', async () => {
    await db.saveWeight('2026-03-10', 70.5);
    await db.saveWeight('2026-03-09', 71);
    await db.deleteWeight('2026-03-09');
    const mock = mockFetch(async () => reply(204));

    expect(await syncModule.sync()).toBe('done');

    const body = JSON.parse(mock.mock.calls[0][1].body as string);
    expect(body.weights).toMatchObject([{ day: '2026-03-10', kg: 70.5 }]);
    expect(body.deletedWeights).toHaveLength(1);
    expect(await db.getBackupStatus()).toMatchObject({ waiting: 0 });
  });

  it('keeps a weight waiting when the upload fails', async () => {
    await db.saveWeight('2026-03-10', 70.5);
    mockFetch(async () => reply(500));

    expect(await syncModule.sync()).toBe('failed');

    expect((await db.getWaiting()).changes.weights).toMatchObject([{ day: '2026-03-10', kg: 70.5 }]);
  });

  it('reads weights from the log, and an old log without them', async () => {
    const weights = [{ uid: 'w1', day: '2026-03-10', kg: 70.5 }];
    mockFetch(async () => reply(200, { entries: [], goal: null, savedMeals: [], weights }));
    expect(await syncModule.downloadLog()).toMatchObject({ weights });

    mockFetch(async () => reply(200, { entries: [], goal: null }));
    expect(await syncModule.downloadLog()).toMatchObject({ weights: [] });
  });
});

describe('downloadLog', () => {
  it('returns the log on a 200', async () => {
    const mock = mockFetch(async () => reply(200, { entries: [cloudEntry], goal: { calories: 1500, carbs: null, protein: null, fat: null } }));
    expect(await syncModule.downloadLog()).toEqual({ entries: [cloudEntry], goal: { calories: 1500, carbs: null, protein: null, fat: null }, savedMeals: [], weights: [] });
    expect(mock.mock.calls[0][0]).toBe('https://backend.example.com/log');
  });

  it.each([
    ['invalid JSON', async () => reply(200, null, () => Promise.reject(new SyntaxError('bad')))],
    ['a bad Entry', async () => reply(200, { entries: [{ ...cloudEntry, meal: 'brunch' }], goal: null })],
    ['a missing uid', async () => reply(200, { entries: [{ ...cloudEntry, uid: undefined }], goal: null })],
    ['a 500', async () => reply(500, { entries: [cloudEntry], goal: { calories: 1500, carbs: null, protein: null, fat: null } })],
    ['no connection', async () => Promise.reject(new Error('offline'))],
  ])('fails on %s', async (_name, answer) => {
    mockFetch(answer);
    expect(await syncModule.downloadLog()).toBe('failed');
  });

  it('is not-set-up on a 401 or missing variables', async () => {
    mockFetch(async () => reply(401));
    expect(await syncModule.downloadLog()).toBe('not-set-up');
    await require('expo-secure-store').deleteItemAsync('session-token');
    expect(await syncModule.downloadLog()).toBe('not-set-up');
  });

  it('times out while reading the body', async () => {
    jest.useFakeTimers();
    mockFetch(async (_url, init) => reply(200, null, () => rejectOnAbort(init.signal)));
    const result = syncModule.downloadLog();
    await jest.advanceTimersByTimeAsync(30000);
    expect(await result).toBe('failed');
  });
});
