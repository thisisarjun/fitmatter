import { weekDays, weekSummary } from './week';

const macros = { carbs: 20, protein: 10, fat: 5 };
const zero = { carbs: 0, protein: 0, fat: 0 };

describe('weekDays', () => {
  test('starts on Monday for a Tuesday', () => {
    const days = weekDays(new Date(2026, 2, 10, 12).getTime());
    expect(days).toHaveLength(7);
    expect(days[0]).toEqual(new Date(2026, 2, 9));
    expect(days[6]).toEqual(new Date(2026, 2, 15));
  });

  test('still starts on Monday late on Sunday', () => {
    expect(weekDays(new Date(2026, 2, 15, 23, 59).getTime())[0]).toEqual(new Date(2026, 2, 9));
  });

  test('starts a new week at Monday midnight', () => {
    expect(weekDays(new Date(2026, 2, 16, 0, 0).getTime())[0]).toEqual(new Date(2026, 2, 16));
  });

  test.each([
    ['European clock change', new Date(2026, 2, 29, 12)],
    ['US clock change', new Date(2026, 2, 8, 12)],
  ])('keeps local midnights across the %s', (_name, now) => {
    const days = weekDays(now.getTime());
    expect(days.map((d) => d.getHours())).toEqual([0, 0, 0, 0, 0, 0, 0]);
    const first = days[0];
    expect(days.map((d) => [d.getFullYear(), d.getMonth(), d.getDate()])).toEqual(
      [0, 1, 2, 3, 4, 5, 6].map((i) => {
        const d = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i);
        return [d.getFullYear(), d.getMonth(), d.getDate()];
      }),
    );
  });
});

describe('weekSummary', () => {
  const now = new Date(2026, 2, 10, 12).getTime();

  test('divides the average by Logged days, not seven', () => {
    const { kcal, average } = weekSummary(
      [
        { day: '2026-03-09', macros, calories: null },
        { day: '2026-03-11', macros, calories: null },
      ],
      now,
    );
    expect(kcal).toEqual([165, 0, 165, 0, 0, 0, 0]);
    expect(average).toEqual({ kcal: 165, ...macros });
  });

  test('counts two Entries on one day as one Logged day', () => {
    const { kcal, average } = weekSummary(
      [
        { day: '2026-03-10', macros, calories: null },
        { day: '2026-03-10', macros, calories: null },
      ],
      now,
    );
    expect(kcal[1]).toBe(330);
    expect(average).toEqual({ kcal: 330, carbs: 40, protein: 20, fat: 10 });
  });

  test('counts typed Calories in the day and the average', () => {
    const snack = { day: '2026-03-10', macros: { carbs: null, protein: null, fat: null }, calories: 250 };
    const { kcal, average } = weekSummary([{ day: '2026-03-10', macros, calories: null }, snack], now);
    expect(kcal[1]).toBe(415);
    expect(average).toEqual({ kcal: 415, ...macros });
  });

  test('ignores Entries outside the week', () => {
    const { kcal, average } = weekSummary(
      [
        { day: '2026-03-08', macros, calories: null },
        { day: '2026-03-16', macros, calories: null },
      ],
      now,
    );
    expect(kcal).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(average).toBeNull();
  });

  test.each([
    ['Berlin clock change', new Date(2026, 9, 25, 12), '2026-10-25'],
    ['New York clock change', new Date(2026, 10, 1, 12), '2026-11-01'],
  ])('puts the Sunday on the %s in the last day', (_name, today, day) => {
    const { kcal } = weekSummary([{ day, macros, calories: null }], today.getTime());
    expect(kcal).toEqual([0, 0, 0, 0, 0, 0, 165]);
  });

  test('has no average without Entries', () => {
    expect(weekSummary([], now).average).toBeNull();
  });

  test('counts an Entry with zero Macros as a Logged day', () => {
    const { average } = weekSummary(
      [
        { day: '2026-03-09', macros: zero, calories: null },
        { day: '2026-03-10', macros, calories: null },
      ],
      now,
    );
    expect(average).toEqual({ kcal: 82.5, carbs: 10, protein: 5, fat: 2.5 });
  });
});
