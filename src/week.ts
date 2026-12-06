import { Macros, calories, totalMacros } from './macros';

export function weekDays(now: number): Date[] {
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
}

export function weekSummary(
  entries: { createdAt: number; macros: Macros }[],
  now: number,
): { kcal: number[]; average: Macros | null } {
  const days = weekDays(now);
  const last = days[6];
  const bounds = [...days.map((d) => d.getTime()), new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1).getTime()];
  const perDay: Macros[][] = days.map(() => []);
  for (const { createdAt, macros } of entries) {
    const i = bounds.findIndex((b, n) => n < 7 && createdAt >= b && createdAt < bounds[n + 1]);
    if (i >= 0) perDay[i].push(macros);
  }
  const logged = perDay.filter((d) => d.length > 0);
  if (logged.length === 0) return { kcal: perDay.map(() => 0), average: null };
  const total = totalMacros(logged.flat());
  return {
    kcal: perDay.map((d) => Math.round(calories(totalMacros(d)))),
    average: { carbs: total.carbs / logged.length, protein: total.protein / logged.length, fat: total.fat / logged.length },
  };
}
