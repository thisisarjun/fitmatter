import { streak } from './streak';

const at = (day: number, h = 12, m = 0) => new Date(2026, 2, day, h, m).getTime();
const now = at(10, 15);
const days = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => at(from + i));

describe('streak', () => {
  it('counts the last 5 days when today is not logged', () => {
    expect(streak(days(5, 9), now)).toBe(5);
  });

  it('adds today when logged', () => {
    expect(streak(days(5, 10), now)).toBe(6);
  });

  it('is 1 with a gap yesterday and today logged', () => {
    expect(streak([...days(5, 7), at(10)], now)).toBe(1);
  });

  it('is 0 when nothing was ever logged', () => {
    expect(streak([], now)).toBe(0);
  });

  it('is 0 when a whole day is missed', () => {
    expect(streak(days(5, 8), now)).toBe(0);
  });

  it('treats 23:59 and 00:01 as different days', () => {
    expect(streak([at(9, 23, 59), at(10, 0, 1)], now)).toBe(2);
  });

  it('counts several entries on one day once', () => {
    expect(streak([at(9, 8), at(9, 20)], now)).toBe(1);
  });

  it('steps calendar days across a month boundary', () => {
    const first = new Date(2026, 3, 1, 12).getTime();
    expect(streak([new Date(2026, 2, 31, 12).getTime(), new Date(2026, 2, 30, 12).getTime()], first)).toBe(2);
  });
});
