import { getFoodByBarcode } from './db';
import { Filling } from '../logic/entryForm';
import { lookupProduct } from './openFoodFacts';

export async function findFood(barcode: string): Promise<(Filling & { source: 'entry' | 'lookup' }) | 'not-found' | 'unavailable'> {
  const own = await getFoodByBarcode(barcode).catch(() => null);
  if (own) return { ...own, source: 'entry' };
  const product = await lookupProduct(barcode);
  if (product === null) return 'not-found';
  if (product === 'unavailable') return product;
  const { name, carbs, protein, fat } = product;
  if (name === undefined && carbs === undefined && protein === undefined && fat === undefined) return 'not-found';
  return { name, barcode, macros: { carbs, protein, fat }, grams: 100, source: 'lookup' };
}
