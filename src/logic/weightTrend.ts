import { addDays } from './days';

type Weight = { day: string; kg: number };

export const TREND_DAYS = 30;

export function weightTrend(weights: Weight[], today: string) {
  const sorted = [...weights].sort((a, b) => a.day.localeCompare(b.day));
  const latest = sorted[sorted.length - 1] ?? null;
  const start = addDays(today, 1 - TREND_DAYS);
  const points = sorted
    .filter((weight) => weight.day >= start && weight.day <= today)
    .map((weight) => ({ offset: daysBetween(start, weight.day), kg: weight.kg }));
  let change: number | null = null;
  if (latest && sorted.length >= 2) {
    const before = sorted.filter((weight) => weight.day <= addDays(latest.day, -7)).pop();
    if (before) change = latest.kg - before.kg;
  }
  return { enough: sorted.length >= 2, latest, change, points };
}

function daysBetween(from: string, to: string): number {
  const utc = (day: string) => {
    const [year, month, date] = day.split('-').map(Number);
    return Date.UTC(year, month - 1, date);
  };
  return Math.round((utc(to) - utc(from)) / 86400000);
}
