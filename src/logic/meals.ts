import { Eaten, totalCalories } from './macros';

export const MEALS = ['breakfast', 'lunch', 'snacks', 'dinner'] as const;
export type Meal = (typeof MEALS)[number];

export const MEAL_LABELS: Record<Meal, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  snacks: 'Snacks',
  dinner: 'Dinner',
};

export function groupByMeal<T extends Eaten & { meal: Meal }>(entries: T[]) {
  return MEALS.map((meal) => {
    const data = entries.filter((e) => e.meal === meal);
    return { meal, kcal: Math.round(totalCalories(data)), data };
  });
}
