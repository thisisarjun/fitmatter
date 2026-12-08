import { Macros, calories, totalMacros } from './macros';

export const MEALS = ['breakfast', 'lunch', 'snacks', 'dinner'] as const;
export type Meal = (typeof MEALS)[number];

export const MEAL_LABELS: Record<Meal, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  snacks: 'Snacks',
  dinner: 'Dinner',
};

export function mealAt(time: Date): Meal {
  const hour = time.getHours();
  if (hour < 11) return 'breakfast';
  if (hour < 16) return 'lunch';
  if (hour < 18) return 'snacks';
  return 'dinner';
}

export function groupByMeal<T extends { meal: Meal; macros: Macros }>(entries: T[]) {
  return MEALS.flatMap((meal) => {
    const data = entries.filter((e) => e.meal === meal);
    if (data.length === 0) return [];
    return [{ meal, kcal: Math.round(calories(totalMacros(data.map((e) => e.macros)))), data }];
  });
}
