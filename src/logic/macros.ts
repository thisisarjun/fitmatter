export type Macros = { carbs: number; protein: number; fat: number };
export type EatenMacros = { [key in keyof Macros]: number | null };
export type Eaten = { macros: EatenMacros; calories: number | null };

export const MACROS = [
  { key: 'carbs', letter: 'C', label: 'Carbs' },
  { key: 'protein', letter: 'P', label: 'Protein' },
  { key: 'fat', letter: 'F', label: 'Fat' },
] as const;

export function macroSplit(total: Macros): Macros {
  const grams = total.carbs + total.protein + total.fat;
  if (grams === 0) return { carbs: 0, protein: 0, fat: 0 };
  return { carbs: total.carbs / grams, protein: total.protein / grams, fat: total.fat / grams };
}

export function calories({ carbs, protein, fat }: EatenMacros): number {
  return (carbs ?? 0) * 4 + (protein ?? 0) * 4 + (fat ?? 0) * 9;
}

// Scales all three Macros by one factor so their Calories come to kcal; null when they hold no Calories to scale.
export function scaleToCalories(macros: Macros, kcal: number): Macros | null {
  const current = calories(macros);
  if (current === 0) return null;
  const by = kcal / current;
  return { carbs: macros.carbs * by, protein: macros.protein * by, fat: macros.fat * by };
}

export function eatenCalories(eaten: Eaten): number {
  return eaten.calories ?? calories(eaten.macros);
}

export function totalCalories(entries: Eaten[]): number {
  return entries.reduce((sum, entry) => sum + eatenCalories(entry), 0);
}

export function totalMacros(entries: EatenMacros[]): Macros {
  return entries.reduce<Macros>(
    (sum, m) => ({
      carbs: sum.carbs + (m.carbs ?? 0),
      protein: sum.protein + (m.protein ?? 0),
      fat: sum.fat + (m.fat ?? 0),
    }),
    { carbs: 0, protein: 0, fat: 0 },
  );
}

export function goalShare(eaten: number, goal: number): number {
  if (goal <= 0) return eaten > 0 ? 1 : 0;
  return Math.min(1, eaten / goal);
}
