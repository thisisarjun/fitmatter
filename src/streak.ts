import { addDays } from './days';

export function streak(days: string[], today: string): number {
  const logged = new Set(days);
  let day = logged.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (logged.has(day)) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}
