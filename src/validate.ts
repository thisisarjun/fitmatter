import { normalizeBarcode } from './barcode';
import { Macros } from './macros';

export type AddForm = {
  barcode: string;
  name: string;
  carbs: string;
  protein: string;
  fat: string;
  grams: string;
};

export type ParsedAdd = { barcode: string | null; name: string; macros: Macros; grams: number };

export function nonNegative(text: string): number | null {
  const value = Number(text.trim().replace(',', '.'));
  return text.trim() !== '' && Number.isFinite(value) && value >= 0 ? value : null;
}

export function parseGrams(text: string): number | null {
  const grams = nonNegative(text);
  return grams !== null && grams > 0 ? grams : null;
}

export function parseFood(form: Pick<AddForm, 'name' | 'carbs' | 'protein' | 'fat'>): { name: string; macros: Macros } | { error: string } {
  const name = form.name.trim();
  if (!name) return { error: 'Name is required' };
  const carbs = nonNegative(form.carbs);
  const protein = nonNegative(form.protein);
  const fat = nonNegative(form.fat);
  if (carbs === null || protein === null || fat === null) {
    return { error: 'Macros must be numbers of 0 or more' };
  }
  if (carbs > 100 || protein > 100 || fat > 100 || carbs + protein + fat > 100.5) {
    return { error: "Macros per 100g can't add up to more than 100g" };
  }
  return { name, macros: { carbs, protein, fat } };
}

export function parseAddForm(form: AddForm): ParsedAdd | { error: string } {
  const food = parseFood(form);
  if ('error' in food) return food;
  const grams = nonNegative(form.grams);
  if (grams === null || grams <= 0) return { error: 'Grams must be more than 0' };
  return { barcode: normalizeBarcode(form.barcode) || null, ...food, grams };
}

export function parseGoal(form: { carbs: string; protein: string; fat: string }): Macros | { error: string } {
  const carbs = nonNegative(form.carbs);
  const protein = nonNegative(form.protein);
  const fat = nonNegative(form.fat);
  if (carbs === null || protein === null || fat === null) return { error: 'Goal must be numbers of 0 or more' };
  if (carbs + protein + fat === 0) return { error: 'Set at least one above 0' };
  return { carbs, protein, fat };
}
