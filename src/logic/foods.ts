import { Eaten } from './macros';

export type Food = Eaten & { name: string; barcode: string | null; grams: number | null };

export const key = (food: Pick<Food, 'name'>) => food.name.trim().toLocaleLowerCase();

export function suggestFoods(foods: Food[], text: string): Food[] {
  const query = text.trim().toLocaleLowerCase();
  const seen = new Set<string>();
  const matches = foods.filter((food) => {
    const name = key(food);
    if (!name.includes(query) || seen.has(name)) return false;
    seen.add(name);
    return true;
  });
  return matches.slice(0, query ? 5 : 10);
}
