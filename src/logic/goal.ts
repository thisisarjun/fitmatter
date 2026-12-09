import { EatenMacros, MACROS, Macros, calories, scaleToCalories } from './macros';
import { nonNegative } from './validate';

export type Goal = EatenMacros & { calories: number };
export type GoalField = 'calories' | keyof Macros;
export type GoalForm = { [key in GoalField]: string } & { base: Macros | null };

const DEFAULT_SPLIT: Macros = { carbs: 0.4, protein: 0.3, fat: 0.3 };
const KCAL_PER_GRAM: Macros = { carbs: 4, protein: 4, fat: 9 };
const KEYS = MACROS.map(({ key }) => key);

const text = (amount: number | null) => (amount === null ? '' : String(Math.round(amount)));

function hasMacros(goal: EatenMacros): goal is Macros {
  return goal.carbs !== null && goal.protein !== null && goal.fat !== null;
}

function typedMacros(form: GoalForm): EatenMacros {
  return { carbs: nonNegative(form.carbs), protein: nonNegative(form.protein), fat: nonNegative(form.fat) };
}

function splitCalories(kcal: number): Macros {
  const grams = (key: keyof Macros) => (kcal * DEFAULT_SPLIT[key]) / KCAL_PER_GRAM[key];
  return { carbs: grams('carbs'), protein: grams('protein'), fat: grams('fat') };
}

export function goalForm(goal: Goal | null): GoalForm {
  const base = goal && hasMacros(goal) ? { carbs: goal.carbs, protein: goal.protein, fat: goal.fat } : null;
  return { calories: text(goal?.calories ?? null), carbs: text(goal?.carbs ?? null), protein: text(goal?.protein ?? null), fat: text(goal?.fat ?? null), base };
}

// Calorie edits scale from base, the Macros before the edit began, so typing digit by digit never compounds rounding.
export function changeGoal(form: GoalForm, field: GoalField, value: string): GoalForm {
  const next = { ...form, [field]: value };
  if (field !== 'calories') {
    const macros = typedMacros(next);
    return { ...next, calories: text(calories(macros)), base: hasMacros(macros) ? macros : null };
  }
  const kcal = nonNegative(value);
  if (kcal === null) return next;
  const macros = (form.base && scaleToCalories(form.base, kcal)) ?? splitCalories(kcal);
  return { ...next, carbs: text(macros.carbs), protein: text(macros.protein), fat: text(macros.fat) };
}

export function parseGoal(form: GoalForm): Goal | { error: string } {
  const kcal = nonNegative(form.calories);
  if (form.calories.trim() !== '' && kcal === null) return { error: 'Goal must be numbers of 0 or more' };
  if (KEYS.every((key) => form[key].trim() === '')) {
    if (!kcal) return { error: 'Set your Calories' };
    const split = splitCalories(kcal);
    return { calories: kcal, carbs: Math.round(split.carbs), protein: Math.round(split.protein), fat: Math.round(split.fat) };
  }
  const macros = typedMacros(form);
  if (!hasMacros(macros)) return { error: 'Macros must be numbers of 0 or more' };
  if (!kcal) return { error: 'Set at least one above 0' };
  return { calories: kcal, ...macros };
}

// Copies made before a goal had its own Calories hold only Macros.
export function readGoal(value: unknown): Goal | null | undefined {
  const goal = value as Partial<Goal> | null | undefined;
  if (goal === null) return null;
  if (!goal || typeof goal !== 'object') return undefined;
  const isAmount = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  const macros = { carbs: goal.carbs ?? null, protein: goal.protein ?? null, fat: goal.fat ?? null };
  const filled = hasMacros(macros) && Object.values(macros).every(isAmount);
  const blank = Object.values(macros).every((n) => n === null);
  if (!filled && !blank) return undefined;
  if (goal.calories === undefined) return filled ? { calories: calories(macros), ...macros } : undefined;
  return isAmount(goal.calories) && goal.calories > 0 ? { calories: goal.calories, ...macros } : undefined;
}
