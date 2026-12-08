import { dayDate, dayKey } from './days';
import { Food } from './foods';
import { Macros } from './macros';
import { MEALS, Meal } from './meals';

export type BackupEntry = Food & { meal: Meal; day: string; createdAt: number };
export type Backup = { entries: BackupEntry[]; goal: Macros | null };
export type CloudEntry = BackupEntry & { uid: string };
export type CloudLog = { entries: CloudEntry[]; goal: Macros | null };

export function formatBackup(backup: Backup): string {
  return JSON.stringify({ app: 'fitmatter', version: 1, ...backup });
}

const isAmount = (value: unknown) => typeof value === 'number' && value >= 0;

function isMacros(value: unknown): value is Macros {
  const macros = value as Macros | null | undefined;
  return !!macros && isAmount(macros.carbs) && isAmount(macros.protein) && isAmount(macros.fat);
}

function isEntry(value: unknown): value is BackupEntry {
  const entry = value as BackupEntry | null;
  return (
    !!entry &&
    typeof entry.name === 'string' &&
    entry.name.trim() !== '' &&
    (entry.barcode === null || typeof entry.barcode === 'string') &&
    isMacros(entry.macros) &&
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
    if (data.goal !== null && !isMacros(data.goal)) return null;
    return { entries: data.entries, goal: data.goal };
  } catch {
    return null;
  }
}
