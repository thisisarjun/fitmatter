import { parseBackup } from './backup';

const entry = {
  name: 'Oats',
  barcode: null,
  macros: { carbs: 60, protein: 13, fat: 7 },
  grams: null,
  meal: 'lunch',
  day: '2026-03-09',
  createdAt: 1000,
};
const backup = { app: 'fitmatter', version: 1, entries: [entry], goal: { carbs: 200, protein: 150, fat: 60 } };

test('reads a backup', () => {
  expect(parseBackup(JSON.stringify(backup))).toEqual({ entries: backup.entries, goal: backup.goal });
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
  ['zero grams', { grams: 0 }],
  ['an unknown meal', { meal: 'brunch' }],
  ['an impossible day', { day: '2026-02-30' }],
  ['no time', { createdAt: null }],
])('rejects the whole backup for an entry with %s', (_name, change) => {
  expect(parseBackup(JSON.stringify({ ...backup, entries: [entry, { ...entry, ...change }] }))).toBeNull();
});
