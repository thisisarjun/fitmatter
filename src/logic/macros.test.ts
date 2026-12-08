import { calories, eatenCalories, goalShare, macroSplit, totalMacros } from './macros';

describe('macroSplit', () => {
  it('shares by grams, not calories', () => {
    expect(macroSplit({ carbs: 50, protein: 30, fat: 20 })).toEqual({ carbs: 0.5, protein: 0.3, fat: 0.2 });
  });

  it('is all zero when there are no grams', () => {
    expect(macroSplit({ carbs: 0, protein: 0, fat: 0 })).toEqual({ carbs: 0, protein: 0, fat: 0 });
  });

  it('gives one macro the full share', () => {
    expect(macroSplit({ carbs: 0, protein: 12, fat: 0 })).toEqual({ carbs: 0, protein: 1, fat: 0 });
  });
});

describe('totalMacros', () => {
  it('sums entries and is zero when empty', () => {
    expect(totalMacros([])).toEqual({ carbs: 0, protein: 0, fat: 0 });
    expect(
      totalMacros([
        { carbs: 1, protein: 2, fat: 3 },
        { carbs: 4, protein: 5, fat: 6 },
      ]),
    ).toEqual({ carbs: 5, protein: 7, fat: 9 });
  });
});

test('calories count 4 per gram of carbs and protein, 9 per gram of fat', () => {
  expect(calories({ carbs: 69, protein: 7.6, fat: 15 })).toBeCloseTo(441.4);
});

test('typed Calories win over the Macros, and blank Macros add nothing', () => {
  const blank = { carbs: null, protein: null, fat: 2 };
  expect(eatenCalories({ macros: blank, calories: 250 })).toBe(250);
  expect(eatenCalories({ macros: blank, calories: null })).toBe(18);
  expect(totalMacros([blank])).toEqual({ carbs: 0, protein: 0, fat: 2 });
});

describe('goalShare', () => {
  it.each([
    [50, 200, 0.25],
    [300, 200, 1],
    [0, 0, 0],
    [5, 0, 1],
  ])('shares %d of %d as %d', (eaten, goal, expected) => {
    expect(goalShare(eaten, goal)).toBe(expected);
  });
});
