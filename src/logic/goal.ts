import { EatenMacros, MACROS, Macros, calories } from './macros';
import { nonNegative } from './validate';

export type Goal = EatenMacros & { calories: number };
export type GoalForm = { calories: string; carbs: string; protein: string; fat: string };

const DEFAULT_SPLIT: Macros = { carbs: 0.4, protein: 0.3, fat: 0.3 };
const KCAL_PER_GRAM: Macros = { carbs: 4, protein: 4, fat: 9 };

export function hasMacros(goal: EatenMacros): goal is Macros {
  return goal.carbs !== null && goal.protein !== null && goal.fat !== null;
}

export function fillGoal(typedCalories: number | null, typed: EatenMacros): Goal | { error: string } {
  if (hasMacros(typed)) {
    const total = calories(typed);
    return total > 0 ? { calories: total, ...typed } : { error: 'Set at least one above 0' };
  }
  if (!typedCalories) return { error: 'Set your Calories' };
  const blank = MACROS.map(({ key }) => key).filter((key) => typed[key] === null);
  if (blank.length === MACROS.length) return { calories: typedCalories, ...typed };

  const left = typedCalories - calories(typed);
  if (left < 0) return { error: `Macros come to more than ${typedCalories} kcal` };
  const share = blank.reduce((sum, key) => sum + DEFAULT_SPLIT[key], 0);
  const filled = { ...typed };
  for (const key of blank) filled[key] = Math.round((left * DEFAULT_SPLIT[key]) / share / KCAL_PER_GRAM[key]);
  return { calories: typedCalories, ...filled };
}

export function parseGoal(form: GoalForm): Goal | { error: string } {
  const read = (text: string) => (text.trim() === '' ? null : nonNegative(text));
  const amounts = { calories: read(form.calories), carbs: read(form.carbs), protein: read(form.protein), fat: read(form.fat) };
  const keys = ['calories', 'carbs', 'protein', 'fat'] as const;
  if (keys.some((key) => form[key].trim() !== '' && amounts[key] === null)) return { error: 'Goal must be numbers of 0 or more' };
  const { calories: typedCalories, ...macros } = amounts;
  return fillGoal(typedCalories, macros);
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
