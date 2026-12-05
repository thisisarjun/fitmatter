import { entryMacros, totalMacros } from './macros';

describe('entryMacros', () => {
  it('scales per-100g macros by grams / 100', () => {
    expect(entryMacros({ carbs: 50, protein: 10, fat: 2 }, 150)).toEqual({ carbs: 75, protein: 15, fat: 3 });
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
