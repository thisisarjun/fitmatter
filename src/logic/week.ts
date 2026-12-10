import { MONTHS, dayKey } from './days';
import { Eaten, Macros, totalCalories, totalMacros } from './macros';

export function weekDays(now: number): Date[] {
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
}

// Noon on the same weekday, so a clock change never moves it into another day.
export function weekBack(now: number, weeks: number): number {
  const date = new Date(now);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - 7 * weeks, 12).getTime();
}

export function weekRange(now: number): string {
  const days = weekDays(now);
  const short = (date: Date) => `${date.getDate()} ${MONTHS[date.getMonth()]}`;
  return `${short(days[0])} – ${short(days[6])}`;
}

export function weekSummary(
  entries: (Eaten & { day: string })[],
  now: number,
): { kcal: number[]; macros: Macros[]; loggedDays: number; average: (Macros & { kcal: number }) | null } {
  const days = weekDays(now).map(dayKey);
  const perDay: Eaten[][] = days.map(() => []);
  for (const { day, ...eaten } of entries) {
    const i = days.indexOf(day);
    if (i >= 0) perDay[i].push(eaten);
  }
  const macros = perDay.map((d) => totalMacros(d.map((eaten) => eaten.macros)));
  const logged = perDay.filter((d) => d.length > 0);
  if (logged.length === 0) return { kcal: perDay.map(() => 0), macros, loggedDays: 0, average: null };
  const week = logged.flat();
  const total = totalMacros(week.map((eaten) => eaten.macros));
  return {
    kcal: perDay.map((d) => Math.round(totalCalories(d))),
    macros,
    loggedDays: logged.length,
    average: {
      kcal: totalCalories(week) / logged.length,
      carbs: total.carbs / logged.length,
      protein: total.protein / logged.length,
      fat: total.fat / logged.length,
    },
  };
}
