import { dayDate, dayKey, dayLabel } from './days';
import { Food } from './foods';
import { Goal, readGoal } from './goal';
import { EatenMacros } from './macros';
import { MEALS, Meal } from './meals';

export type BackupEntry = Food & { meal: Meal; day: string; createdAt: number };
export type CloudEntry = BackupEntry & { uid: string };
export type CloudItem = Food & { uid: string };
export type CloudSavedMeal = { uid: string; name: string; createdAt: number; items: CloudItem[] };
export type CloudWeight = { uid: string; day: string; kg: number };
export type CloudLog = { entries: CloudEntry[]; goal: Goal | null; savedMeals: CloudSavedMeal[]; weights: CloudWeight[] };

const isAmount = (value: unknown) => typeof value === 'number' && value >= 0;

function isEatenMacros(value: unknown): value is EatenMacros {
  const macros = value as EatenMacros | null | undefined;
  return !!macros && [macros.carbs, macros.protein, macros.fat].every((amount) => amount === null || isAmount(amount));
}

// Copies made before typed Calories existed have no calories field.
const withCalories = <T extends BackupEntry>(entry: T): T => ({ ...entry, calories: entry.calories ?? null });

function isEntry(value: unknown): value is BackupEntry {
  const entry = value as BackupEntry | null;
  return (
    !!entry &&
    typeof entry.name === 'string' &&
    entry.name.trim() !== '' &&
    (entry.barcode === null || typeof entry.barcode === 'string') &&
    isEatenMacros(entry.macros) &&
    (entry.calories === undefined || entry.calories === null || isAmount(entry.calories)) &&
    (entry.grams === null || (typeof entry.grams === 'number' && entry.grams > 0)) &&
    MEALS.includes(entry.meal) &&
    typeof entry.day === 'string' &&
    dayKey(dayDate(entry.day)) === entry.day &&
    isAmount(entry.createdAt)
  );
}

const isText = (value: unknown) => typeof value === 'string' && value.trim() !== '';

function isItem(value: unknown): value is CloudItem {
  const item = value as CloudItem | null;
  return (
    !!item &&
    isText(item.uid) &&
    isText(item.name) &&
    (item.barcode === null || typeof item.barcode === 'string') &&
    isEatenMacros(item.macros) &&
    (item.calories === null || isAmount(item.calories)) &&
    (item.grams === null || (typeof item.grams === 'number' && item.grams > 0))
  );
}

function isSavedMeal(value: unknown): value is CloudSavedMeal {
  const meal = value as CloudSavedMeal | null;
  return !!meal && isText(meal.uid) && isText(meal.name) && isAmount(meal.createdAt) && Array.isArray(meal.items) && meal.items.every(isItem);
}

function isWeight(value: unknown): value is CloudWeight {
  const weight = value as CloudWeight | null;
  return !!weight && isText(weight.uid) && typeof weight.day === 'string' && dayKey(dayDate(weight.day)) === weight.day && typeof weight.kg === 'number' && weight.kg > 0;
}

export function parseCloudLog(data: unknown): CloudLog | null {
  const log = data as { entries?: unknown; goal?: unknown; savedMeals?: unknown; weights?: unknown } | null;
  if (!log || !Array.isArray(log.entries)) return null;
  const hasUid = (entry: unknown) => isEntry(entry) && typeof (entry as CloudEntry).uid === 'string' && (entry as CloudEntry).uid.trim() !== '';
  if (!log.entries.every(hasUid)) return null;
  const goal = readGoal(log.goal);
  if (goal === undefined) return null;
  const savedMeals = log.savedMeals ?? [];
  if (!Array.isArray(savedMeals) || !savedMeals.every(isSavedMeal)) return null;
  const weights = log.weights ?? [];
  if (!Array.isArray(weights) || !weights.every(isWeight)) return null;
  return { entries: (log.entries as CloudEntry[]).map(withCalories), goal, savedMeals, weights };
}

export function formatBackedUpAt(backedUpAt: number, now: Date): string {
  const at = new Date(backedUpAt);
  const day = dayLabel(dayKey(at), dayKey(now));
  const time = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
  return `${day === 'Today' ? 'today' : day}, ${time}`;
}
