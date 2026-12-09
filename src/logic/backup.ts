import { dayDate, dayKey, dayLabel } from './days';
import { Food } from './foods';
import { Goal, readGoal } from './goal';
import { EatenMacros } from './macros';
import { MEALS, Meal } from './meals';

export type BackupEntry = Food & { meal: Meal; day: string; createdAt: number };
export type Backup = { entries: BackupEntry[]; goal: Goal | null };
export type CloudEntry = BackupEntry & { uid: string };
export type CloudLog = { entries: CloudEntry[]; goal: Goal | null };

export function formatBackup(backup: Backup): string {
  return JSON.stringify({ app: 'fitmatter', version: 1, ...backup });
}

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

export function parseBackup(text: string): Backup | null {
  try {
    const data = JSON.parse(text);
    if (data?.app !== 'fitmatter' || data.version !== 1) return null;
    if (!Array.isArray(data.entries) || !data.entries.every(isEntry)) return null;
    const goal = readGoal(data.goal);
    if (goal === undefined) return null;
    return { entries: data.entries.map(withCalories), goal };
  } catch {
    return null;
  }
}

export function parseCloudLog(data: unknown): CloudLog | null {
  const log = data as { entries?: unknown; goal?: unknown } | null;
  if (!log || !Array.isArray(log.entries)) return null;
  const hasUid = (entry: unknown) => isEntry(entry) && typeof (entry as CloudEntry).uid === 'string' && (entry as CloudEntry).uid.trim() !== '';
  if (!log.entries.every(hasUid)) return null;
  const goal = readGoal(log.goal);
  if (goal === undefined) return null;
  return { entries: (log.entries as CloudEntry[]).map(withCalories), goal };
}

export function formatBackedUpAt(backedUpAt: number, now: Date): string {
  const at = new Date(backedUpAt);
  const day = dayLabel(dayKey(at), dayKey(now));
  const time = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
  return `${day === 'Today' ? 'today' : day}, ${time}`;
}
