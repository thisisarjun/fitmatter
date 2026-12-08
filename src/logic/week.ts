import { dayKey } from './days';
import { Eaten, Macros, totalCalories, totalMacros } from './macros';

export function weekDays(now: number): Date[] {
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
}

export function weekSummary(
  entries: (Eaten & { day: string })[],
  now: number,
): { kcal: number[]; average: (Macros & { kcal: number }) | null } {
  const days = weekDays(now).map(dayKey);
  const perDay: Eaten[][] = days.map(() => []);
  for (const { day, ...eaten } of entries) {
    const i = days.indexOf(day);
    if (i >= 0) perDay[i].push(eaten);
  }
  const logged = perDay.filter((d) => d.length > 0);
  if (logged.length === 0) return { kcal: perDay.map(() => 0), average: null };
  const week = logged.flat();
  const total = totalMacros(week.map((eaten) => eaten.macros));
  return {
    kcal: perDay.map((d) => Math.round(totalCalories(d))),
    average: {
      kcal: totalCalories(week) / logged.length,
      carbs: total.carbs / logged.length,
      protein: total.protein / logged.length,
      fat: total.fat / logged.length,
    },
  };
}
