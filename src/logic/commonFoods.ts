import data from '../data/commonFoods.json';
import { Food, key } from './foods';

export const commonFoods: Food[] = data.map(({ name, carbs, protein, fat, calories }) => ({
  name,
  barcode: null,
  grams: 100,
  calories,
  macros: { carbs, protein, fat },
}));

export function suggestCommonFoods(text: string, own: Food[]): Food[] {
  const words = text.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const taken = new Set(own.map(key));
  const matches = commonFoods.filter((food) => {
    const name = key(food);
    return !taken.has(name) && words.every((word) => name.includes(word));
  });
  const starts = (food: Food) => (key(food).startsWith(words[0]) ? 0 : 1);
  return matches.sort((a, b) => starts(a) - starts(b)).slice(0, 5);
}
