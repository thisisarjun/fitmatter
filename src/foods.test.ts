import type { Food } from './db';
import { suggestFoods } from './foods';

const macros = { carbs: 20, protein: 10, fat: 5 };
const food = (name: string, carbs = 20): Food => ({ name, barcode: null, macros: { ...macros, carbs }, grams: null });
const names = (foods: Food[]) => foods.map((f) => f.name);

describe('suggestFoods', () => {
  test('matches anywhere in the name and keeps the order', () => {
    const foods = [food('Banana'), food('Oats'), food('Rolled oats')];
    expect(names(suggestFoods(foods, 'oa'))).toEqual(['Oats', 'Rolled oats']);
  });

  test('keeps one Food per name, the newest', () => {
    const result = suggestFoods([food('Oats', 30), food('Oats', 10)], 'oats');
    expect(result).toEqual([food('Oats', 30)]);
  });

  test('treats names as one ignoring case and outer spaces', () => {
    const result = suggestFoods([food('Õun'), food('õun ')], 'õ');
    expect(names(result)).toEqual(['Õun']);
  });

  test('returns 5 with text and 10 when blank, after removing duplicates', () => {
    const foods = Array.from({ length: 12 }, (_, i) => food(`Apple ${i}`));
    const withDuplicates = [food('Apple 0'), ...foods];
    expect(suggestFoods(withDuplicates, 'a')).toHaveLength(5);
    expect(names(suggestFoods(withDuplicates, ' '))).toEqual(foods.slice(0, 10).map((f) => f.name));
  });
});
