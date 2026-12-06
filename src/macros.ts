export type Macros = { carbs: number; protein: number; fat: number };

export function entryMacros(per100g: Macros, grams: number): Macros {
  const factor = grams / 100;
  return {
    carbs: per100g.carbs * factor,
    protein: per100g.protein * factor,
    fat: per100g.fat * factor,
  };
}

export function macroSplit(total: Macros): Macros {
  const grams = total.carbs + total.protein + total.fat;
  if (grams === 0) return { carbs: 0, protein: 0, fat: 0 };
  return { carbs: total.carbs / grams, protein: total.protein / grams, fat: total.fat / grams };
}

export function calories({ carbs, protein, fat }: Macros): number {
  return carbs * 4 + protein * 4 + fat * 9;
}

export function totalMacros(entries: Macros[]): Macros {
  return entries.reduce(
    (sum, m) => ({
      carbs: sum.carbs + m.carbs,
      protein: sum.protein + m.protein,
      fat: sum.fat + m.fat,
    }),
    { carbs: 0, protein: 0, fat: 0 },
  );
}

export function goalShare(eaten: number, goal: number): number {
  if (goal <= 0) return eaten > 0 ? 1 : 0;
  return Math.min(1, eaten / goal);
}
