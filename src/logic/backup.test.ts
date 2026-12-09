import { formatBackedUpAt, parseBackup, parseCloudLog } from './backup';

const entry = {
  name: 'Oats',
  barcode: null,
  macros: { carbs: 60, protein: 13, fat: 7 },
  calories: null,
  grams: null,
  meal: 'lunch',
  day: '2026-03-09',
  createdAt: 1000,
};
const backup = { app: 'fitmatter', version: 1, entries: [entry], goal: { calories: 1500, carbs: null, protein: null, fat: null } };

test('reads a backup', () => {
  expect(parseBackup(JSON.stringify(backup))).toEqual({ entries: backup.entries, goal: backup.goal });
});

test('reads Entries from before typed Calories, and with blank Macros', () => {
  const { calories, ...old } = entry;
  const snack = { ...entry, macros: { carbs: null, protein: null, fat: null }, calories: 250 };
  const entries = [old, snack];
  expect(parseBackup(JSON.stringify({ ...backup, entries }))?.entries).toEqual([entry, snack]);
  const cloud = entries.map((e) => ({ ...e, uid: 'abc' }));
  expect(parseCloudLog({ entries: cloud, goal: null })?.entries).toMatchObject([{ calories: null }, { calories: 250 }]);
});

test('reads a goal saved before it had its own Calories', () => {
  const old = { ...backup, goal: { carbs: 200, protein: 150, fat: 60 } };
  expect(parseBackup(JSON.stringify(old))?.goal).toEqual({ calories: 1940, carbs: 200, protein: 150, fat: 60 });
});

test('reads a backup without a goal', () => {
  expect(parseBackup(JSON.stringify({ ...backup, goal: null }))).toMatchObject({ goal: null });
});

test.each([
  ['broken JSON', '{'],
  ['JSON null', 'null'],
  ['another app', JSON.stringify({ ...backup, app: 'other' })],
  ['a newer version', JSON.stringify({ ...backup, version: 2 })],
  ['no entries list', JSON.stringify({ ...backup, entries: undefined })],
  ['a missing goal', JSON.stringify({ ...backup, goal: undefined })],
  ['a bad goal', JSON.stringify({ ...backup, goal: { carbs: 'x', protein: 1, fat: 1 } })],
])('rejects %s', (_name, text) => {
  expect(parseBackup(text)).toBeNull();
});

test.each([
  ['a blank name', { name: ' ' }],
  ['a numeric barcode', { barcode: 123 }],
  ['a missing macro', { macros: { carbs: 1, protein: 1 } }],
  ['a negative macro', { macros: { carbs: -1, protein: 1, fat: 1 } }],
  ['negative calories', { calories: -1 }],
  ['text calories', { calories: '250' }],
  ['zero grams', { grams: 0 }],
  ['an unknown meal', { meal: 'brunch' }],
  ['an impossible day', { day: '2026-02-30' }],
  ['no time', { createdAt: null }],
])('rejects the whole backup for an entry with %s', (_name, change) => {
  expect(parseBackup(JSON.stringify({ ...backup, entries: [entry, { ...entry, ...change }] }))).toBeNull();
});

describe('parseCloudLog', () => {
  const cloud = { uid: 'abc', ...entry };
  const log = { entries: [cloud], goal: backup.goal };

  test('reads a cloud log', () => {
    expect(parseCloudLog(log)).toEqual(log);
  });

  test('reads a log with no goal', () => {
    expect(parseCloudLog({ entries: [], goal: null })).toEqual({ entries: [], goal: null });
  });

  test.each([
    ['null', null],
    ['no entries list', { goal: null }],
    ['a missing goal', { entries: [cloud] }],
    ['a bad goal', { entries: [cloud], goal: { carbs: 'x', protein: 1, fat: 1 } }],
    ['a bad Entry', { entries: [cloud, { ...cloud, meal: 'brunch' }], goal: null }],
    ['a missing uid', { entries: [entry], goal: null }],
    ['a blank uid', { entries: [{ ...cloud, uid: '  ' }], goal: null }],
    ['a numeric uid', { entries: [{ ...cloud, uid: 5 }], goal: null }],
  ])('rejects %s', (_name, data) => {
    expect(parseCloudLog(data)).toBeNull();
  });
});

describe('formatBackedUpAt', () => {
  const now = new Date(2026, 11, 8, 18, 30);

  test.each([
    ['today', new Date(2026, 11, 8, 14, 5), 'today, 14:05'],
    ['yesterday', new Date(2026, 11, 7, 9, 3), 'Yesterday, 09:03'],
    ['an older day', new Date(2026, 11, 1, 23, 59), 'Tue 1 Dec, 23:59'],
  ])('words %s', (_name, at, expected) => {
    expect(formatBackedUpAt(at.getTime(), now)).toBe(expected);
  });
});
