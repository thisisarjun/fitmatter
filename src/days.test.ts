import { addDays, dayDate, dayKey, dayLabel } from './days';

describe('dayKey', () => {
  it('uses the local date', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('round-trips with dayDate', () => {
    expect(dayKey(dayDate('2026-03-29'))).toBe('2026-03-29');
  });
});

describe('addDays', () => {
  it('crosses a year end', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it.each([
    ['2026-03-29', '2026-03-28', '2026-03-30'],
    ['2026-10-25', '2026-10-24', '2026-10-26'],
  ])('steps over the clock change on %s', (day, before, after) => {
    expect(addDays(day, -1)).toBe(before);
    expect(addDays(day, 1)).toBe(after);
    expect(addDays(before, 1)).toBe(day);
    expect(addDays(after, -1)).toBe(day);
  });
});

describe('dayLabel', () => {
  it.each([
    ['2026-12-09', 'Today'],
    ['2026-12-08', 'Yesterday'],
    ['2026-12-07', 'Mon 7 Dec'],
  ])('labels %s as %s', (day, label) => {
    expect(dayLabel(day, '2026-12-09')).toBe(label);
  });
});
