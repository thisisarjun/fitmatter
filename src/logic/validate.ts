import { Macros } from './macros';

export function nonNegative(text: string): number | null {
  const value = Number(text.trim().replace(',', '.'));
  return text.trim() !== '' && Number.isFinite(value) && value >= 0 ? value : null;
}

export function parseGrams(text: string): number | null {
  const grams = nonNegative(text);
  return grams !== null && grams > 0 ? grams : null;
}

export function parseGoal(form: { carbs: string; protein: string; fat: string }): Macros | { error: string } {
  const carbs = nonNegative(form.carbs);
  const protein = nonNegative(form.protein);
  const fat = nonNegative(form.fat);
  if (carbs === null || protein === null || fat === null) return { error: 'Goal must be numbers of 0 or more' };
  if (carbs + protein + fat === 0) return { error: 'Set at least one above 0' };
  return { carbs, protein, fat };
}
