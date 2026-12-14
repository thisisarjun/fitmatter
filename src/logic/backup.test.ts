import { formatBackedUpAt, parseCloudLog } from './backup';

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

test('reads Entries from before typed Calories, and with blank Macros', () => {
  const { calories, ...old } = entry;
  const snack = { ...entry, macros: { carbs: null, protein: null, fat: null }, calories: 250 };
  const entries = [old, snack];
    const cloud = entries.map((e) => ({ ...e, uid: 'abc' }));
  expect(parseCloudLog({ entries: cloud, goal: null })?.entries).toMatchObject([{ calories: null }, { calories: 250 }]);
});

test('reads a goal saved before it had its own Calories', () => {
  const old = { carbs: 200, protein: 150, fat: 60 };
  expect(parseCloudLog({ entries: [], goal: old })?.goal).toEqual({ calories: 1940, carbs: 200, protein: 150, fat: 60 });
});

describe('parseCloudLog', () => {
  const cloud = { uid: 'abc', ...entry };
  const log = { entries: [cloud], goal: backup.goal, savedMeals: [], weights: [] };

  test('reads a cloud log', () => {
    expect(parseCloudLog(log)).toEqual(log);
  });

  test('reads a log with no goal', () => {
    expect(parseCloudLog({ entries: [], goal: null })).toEqual({ entries: [], goal: null, savedMeals: [], weights: [] });
  });

  test('reads Saved meals with their items', () => {
    const savedMeals = [{ uid: 'm1', name: 'Usual', createdAt: 5, items: [{ uid: 'i1', name: 'Rice', barcode: null, calories: null, macros: entry.macros, grams: 100 }] }];
    expect(parseCloudLog({ ...log, savedMeals })?.savedMeals).toEqual(savedMeals);
  });

  test('reads weights', () => {
    const weights = [{ uid: 'w1', day: '2026-03-10', kg: 70.5 }];
    expect(parseCloudLog({ ...log, weights })?.weights).toEqual(weights);
  });

  test.each([
    ['a weight list that is not a list', { ...log, weights: {} }],
    ['a weight with no uid', { ...log, weights: [{ uid: '', day: '2026-03-10', kg: 70 }] }],
    ['a weight on a bad day', { ...log, weights: [{ uid: 'w1', day: '2026-13-40', kg: 70 }] }],
    ['a weight of zero', { ...log, weights: [{ uid: 'w1', day: '2026-03-10', kg: 0 }] }],
    ['a Saved meal list that is not a list', { ...log, savedMeals: {} }],
    ['a Saved meal with no name', { ...log, savedMeals: [{ uid: 'm1', name: '', createdAt: 5, items: [] }] }],
    ['a Saved meal item with bad Macros', { ...log, savedMeals: [{ uid: 'm1', name: 'A', createdAt: 5, items: [{ uid: 'i1', name: 'Rice', barcode: null, calories: null, macros: { carbs: -1, protein: 0, fat: 0 }, grams: null }] }] }],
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
