type Input = { now: Date; hour: number; minute: number; loggedToday: boolean; count: number };

export function reminderTimes({ now, hour, minute, loggedToday, count }: Input): Date[] {
  const todays = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute);
  const first = loggedToday || todays <= now ? 1 : 0;
  return Array.from({ length: count }, (_, i) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + first + i, hour, minute));
}
