import { groupByMeal } from './meals';

const macros = { carbs: 10, protein: 0, fat: 0 };
const calories = null;

test('groups Entries under all four Meals, keeping input order within a Meal', () => {
  const groups = groupByMeal([
    { id: 1, meal: 'dinner' as const, macros, calories },
    { id: 2, meal: 'breakfast' as const, macros, calories },
    { id: 3, meal: 'dinner' as const, macros, calories: 250 },
  ]);

  expect(groups.map((g) => ({ meal: g.meal, kcal: g.kcal, ids: g.data.map((e) => e.id) }))).toEqual([
    { meal: 'breakfast', kcal: 40, ids: [2] },
    { meal: 'lunch', kcal: 0, ids: [] },
    { meal: 'snacks', kcal: 0, ids: [] },
    { meal: 'dinner', kcal: 290, ids: [1, 3] },
  ]);
});

test('rounds Calories after summing', () => {
  const tiny = { carbs: 0.1, protein: 0, fat: 0 };
  const groups = groupByMeal([
    { meal: 'lunch' as const, macros: tiny, calories },
    { meal: 'lunch' as const, macros: tiny, calories },
  ]);

  expect(groups.find((g) => g.meal === 'lunch')?.kcal).toBe(1);
});
