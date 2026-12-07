import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { dayKey } from './logic/days';

export function useDay() {
  const [{ day, today }, setState] = useState(() => {
    const now = dayKey(new Date());
    return { day: now, today: now };
  });

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const now = dayKey(new Date());
      setState((current) => (current.today === now ? current : { day: now, today: now }));
    });
    return () => sub.remove();
  }, []);

  return { day, today, setDay: (next: string) => setState((current) => ({ ...current, day: next })) };
}
