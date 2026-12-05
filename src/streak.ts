const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function streak(timestamps: number[], now: number): number {
  const logged = new Set(timestamps.map((t) => dayKey(new Date(t))));
  const day = new Date(now);
  if (!logged.has(dayKey(day))) day.setDate(day.getDate() - 1);
  let count = 0;
  while (logged.has(dayKey(day))) {
    count++;
    day.setDate(day.getDate() - 1);
  }
  return count;
}
