import { commonFoods, suggestCommonFoods } from './commonFoods';
import { Food } from './foods';

const ours = (name: string): Food => ({ name, barcode: null, grams: 100, calories: null, macros: { carbs: 1, protein: 1, fat: 1 } });
const names = (foods: Food[]) => foods.map((f) => f.name);

describe('commonFoods', () => {
  test('holds hundreds of Foods, each per 100 g with Macros and Calories', () => {
    expect(commonFoods.length).toBeGreaterThanOrEqual(300);
    for (const food of commonFoods) {
      expect(food.grams).toBe(100);
      expect(food.barcode).toBeNull();
      expect(food.calories).not.toBeNull();
      expect(food.macros.carbs).not.toBeNull();
    }
  });

  test('has one Food per name', () => {
    const keys = commonFoods.map((f) => f.name.toLocaleLowerCase());
    expect(new Set(keys).size).toBe(keys.length);
  });

  test('banana is there with its numbers', () => {
    const banana = commonFoods.find((f) => f.name === 'Banana');
    expect(banana).toMatchObject({ grams: 100, calories: 89, macros: { carbs: 22.8, protein: 1.1, fat: 0.3 } });
  });
});

describe('suggestCommonFoods', () => {
  test('finds a common food never eaten before', () => {
    expect(names(suggestCommonFoods('banana', []))).toContain('Banana');
  });

  test('shows nothing for blank text', () => {
    expect(suggestCommonFoods('  ', [])).toEqual([]);
  });

  test('puts names that start with the text first', () => {
    const result = names(suggestCommonFoods('rice', []));
    expect(result[0].toLocaleLowerCase().startsWith('rice')).toBe(true);
  });

  test('matches every word, in any order', () => {
    expect(names(suggestCommonFoods('cooked rice', []))).toContain('Rice, white, cooked');
  });

  test('ignores case and outer spaces', () => {
    expect(names(suggestCommonFoods('  BANANA ', []))).toContain('Banana');
  });

  test('returns at most 5', () => {
    expect(suggestCommonFoods('a', [])).toHaveLength(5);
  });

  test('leaves out a food the user already has under that name', () => {
    const result = names(suggestCommonFoods('banana', [ours(' banana ')]));
    expect(result).not.toContain('Banana');
  });

  test('finds nothing for text that matches no food', () => {
    expect(suggestCommonFoods('zzzqqq', [])).toEqual([]);
  });
});
