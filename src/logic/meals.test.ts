import { groupByMeal, mealAt } from './meals';

const macros = { carbs: 10, protein: 0, fat: 0 };

test('groups Entries by Meal in day order, keeping input order within a Meal', () => {
  const groups = groupByMeal([
    { id: 1, meal: 'dinner' as const, macros },
    { id: 2, meal: 'breakfast' as const, macros },
    { id: 3, meal: 'dinner' as const, macros },
  ]);

  expect(groups.map((g) => ({ meal: g.meal, ids: g.data.map((e) => e.id) }))).toEqual([
    { meal: 'breakfast', ids: [2] },
    { meal: 'dinner', ids: [1, 3] },
  ]);
});

test('has no groups without Entries', () => {
  expect(groupByMeal([])).toEqual([]);
});

test('rounds Calories after summing', () => {
  const tiny = { carbs: 0.1, protein: 0, fat: 0 };
  const [group] = groupByMeal([
    { meal: 'lunch' as const, macros: tiny },
    { meal: 'lunch' as const, macros: tiny },
  ]);

  expect(group.kcal).toBe(1);
});

test.each([
  ['10:59', 'breakfast'],
  ['11:00', 'lunch'],
  ['15:59', 'lunch'],
  ['16:00', 'snacks'],
  ['17:59', 'snacks'],
  ['18:00', 'dinner'],
])('suggests a Meal at %s', (time, meal) => {
  expect(mealAt(new Date(`2026-03-10T${time}:00`))).toBe(meal);
});
