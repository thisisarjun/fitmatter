import { streak } from './streak';

const today = '2026-03-10';
const days = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => `2026-03-${String(from + i).padStart(2, '0')}`);

describe('streak', () => {
  it('counts the last 5 days when today is not logged', () => {
    expect(streak(days(5, 9), today)).toBe(5);
  });

  it('adds today when logged', () => {
    expect(streak(days(5, 10), today)).toBe(6);
  });

  it('is 1 with a gap yesterday and today logged', () => {
    expect(streak([...days(5, 7), '2026-03-10'], today)).toBe(1);
  });

  it('is 0 when nothing was ever logged', () => {
    expect(streak([], today)).toBe(0);
  });

  it('is 0 when a whole day is missed', () => {
    expect(streak(days(5, 8), today)).toBe(0);
  });

  it('counts a day listed twice once', () => {
    expect(streak(['2026-03-09', '2026-03-09'], today)).toBe(1);
  });

  it('steps calendar days across a month boundary', () => {
    expect(streak(['2026-03-31', '2026-03-30'], '2026-04-01')).toBe(2);
  });

  it('joins both sides when a missed day is filled in', () => {
    expect(streak(['2026-03-06', '2026-03-07', '2026-03-09'], today)).toBe(1);
    expect(streak(['2026-03-06', '2026-03-07', '2026-03-08', '2026-03-09'], today)).toBe(4);
  });
});
