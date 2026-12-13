import { weightTrend } from './weightTrend';

const w = (day: string, kg: number) => ({ day, kg });

describe('weightTrend', () => {
  test('fewer than 2 weights has no trend', () => {
    expect(weightTrend([], '2026-03-10').enough).toBe(false);
    expect(weightTrend([w('2026-03-10', 80)], '2026-03-10').enough).toBe(false);
  });

  test('latest is the newest weight', () => {
    const trend = weightTrend([w('2026-03-01', 82), w('2026-03-09', 80.5)], '2026-03-10');
    expect(trend.latest).toEqual({ day: '2026-03-09', kg: 80.5 });
  });

  test('change compares the latest with exactly 7 days earlier', () => {
    const trend = weightTrend([w('2026-03-03', 82), w('2026-03-04', 81), w('2026-03-10', 80)], '2026-03-10');
    expect(trend.change).toBeCloseTo(-2);
  });

  test('change uses the nearest earlier weight when 7 days earlier is empty', () => {
    const trend = weightTrend([w('2026-02-20', 85), w('2026-03-01', 82), w('2026-03-08', 81), w('2026-03-10', 80)], '2026-03-10');
    expect(trend.change).toBeCloseTo(-2);
  });

  test('change is null with no weight on or before 7 days earlier', () => {
    const trend = weightTrend([w('2026-03-05', 81), w('2026-03-10', 80)], '2026-03-10');
    expect(trend.enough).toBe(true);
    expect(trend.change).toBeNull();
  });

  test('change counts calendar days across a clock change', () => {
    const trend = weightTrend([w('2026-03-24', 81), w('2026-03-31', 80)], '2026-03-31');
    expect(trend.change).toBeCloseTo(-1);
    const us = weightTrend([w('2026-03-03', 81), w('2026-03-10', 80)], '2026-03-10');
    expect(us.change).toBeCloseTo(-1);
  });

  test('points cover the last 30 days, skip empty days and old weights', () => {
    const trend = weightTrend(
      [w('2026-02-01', 90), w('2026-02-09', 85), w('2026-02-20', 83), w('2026-03-10', 80)],
      '2026-03-10',
    );
    expect(trend.points).toEqual([
      { offset: 0, kg: 85 },
      { offset: 11, kg: 83 },
      { offset: 29, kg: 80 },
    ]);
  });
});
