import { Food } from './foods';
import { Eaten, EatenMacros, Macros, eatenCalories, scaleToCalories } from './macros';
import { nonNegative, parseGrams } from './validate';

export type Filling = { name?: string; barcode: string | null; macros: Partial<EatenMacros>; calories?: number | null; grams: number | null };

type Amounts = Partial<EatenMacros> & { calories?: number | null };

export type EntryForm = {
  name: string;
  calories: string | null;
  carbs: string;
  protein: string;
  fat: string;
  grams: string;
  barcode: string | null;
  base: { amounts: Amounts; grams: number } | null;
  // The Macros before a Calories edit began, so typing digit by digit never compounds rounding.
  macroBase: Macros | null;
  picked: boolean;
};

export type FormField = 'name' | 'calories' | 'carbs' | 'protein' | 'fat' | 'grams';

const MACRO_KEYS = ['carbs', 'protein', 'fat'] as const;
const AMOUNT_KEYS = ['calories', ...MACRO_KEYS] as const;

export const emptyForm: EntryForm = {
  name: '',
  calories: null,
  carbs: '',
  protein: '',
  fat: '',
  grams: '',
  barcode: null,
  base: null,
  macroBase: null,
  picked: false,
};

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function fillAmounts(form: EntryForm, amounts: Amounts, scale = 1): EntryForm {
  const next = { ...form };
  for (const key of AMOUNT_KEYS) {
    const value = amounts[key];
    if (value !== undefined && value !== null) next[key] = String(round(value * scale));
  }
  return next;
}

function typedEaten(form: EntryForm): Eaten {
  return {
    calories: nonNegative(form.calories ?? ''),
    macros: { carbs: nonNegative(form.carbs), protein: nonNegative(form.protein), fat: nonNegative(form.fat) },
  };
}

function completeMacros(form: EntryForm): Macros | null {
  const { carbs, protein, fat } = typedEaten(form).macros;
  return carbs !== null && protein !== null && fat !== null && carbs + protein + fat > 0 ? { carbs, protein, fat } : null;
}

export function caloriesFollowMacros(form: EntryForm): boolean {
  return completeMacros(form) !== null;
}

function followMacros(form: EntryForm): EntryForm {
  const macroBase = completeMacros(form);
  if (!macroBase) return { ...form, macroBase };
  return { ...form, calories: null, macroBase, base: form.base && { ...form.base, amounts: { ...form.base.amounts, calories: null } } };
}

function withGramsBase(form: EntryForm, amounts: Amounts): EntryForm {
  const grams = parseGrams(form.grams);
  return { ...form, base: grams === null ? null : { amounts, grams } };
}

function changeCalories(form: EntryForm): EntryForm {
  const kcal = nonNegative(form.calories ?? '');
  const scaled = form.macroBase && kcal !== null ? scaleToCalories(form.macroBase, kcal) : null;
  if (!scaled) {
    const { macros, calories } = typedEaten(form);
    return withGramsBase(form, { ...macros, calories });
  }
  return withGramsBase(fillAmounts(form, scaled), { ...scaled, calories: null });
}

export function fillForm({ name = '', barcode, macros, calories, grams }: Filling, picked = false): EntryForm {
  const amounts = { ...macros, calories };
  const form = {
    ...emptyForm,
    name,
    grams: grams === null ? '' : String(grams),
    barcode,
    base: grams === null ? null : { amounts, grams },
    picked,
  };
  return followMacros(fillAmounts(form, amounts));
}

export function isComplete({ name, macros, calories }: Filling): boolean {
  if (!name?.trim()) return false;
  if (calories) return true;
  const { carbs, protein, fat } = macros;
  if (carbs == null || protein == null || fat == null) return false;
  return carbs + protein + fat > 0;
}

export function changeField(form: EntryForm, field: FormField, text: string): EntryForm {
  const next = { ...form, [field]: text };
  if (field === 'name') return form.picked ? { ...next, barcode: null } : next;
  if (field === 'calories') return changeCalories(next);
  if (field !== 'grams') {
    const { macros, calories } = typedEaten(next);
    return followMacros(withGramsBase(next, { ...macros, calories }));
  }
  const grams = parseGrams(next.grams);
  if (!next.base || grams === null) return next;
  return followMacros(fillAmounts(next, next.base.amounts, grams / next.base.grams));
}

export function setBarcode(form: EntryForm, barcode: string): EntryForm {
  return { ...form, barcode };
}

export function liveCalories(form: EntryForm): number {
  return Math.round(eatenCalories(typedEaten(form)));
}

export function parseEntryForm(form: EntryForm): Food | { error: string } {
  const name = form.name.trim();
  if (!name) return { error: 'Name is required' };
  const eaten = typedEaten(form);
  if (form.calories?.trim() && eaten.calories === null) return { error: 'Calories must be a number of 0 or more' };
  if (MACRO_KEYS.some((key) => form[key].trim() !== '' && eaten.macros[key] === null)) {
    return { error: 'Macros must be numbers of 0 or more' };
  }
  if (eatenCalories(eaten) === 0) return { error: 'Enter Calories or at least one Macro' };
  const grams = form.grams.trim() === '' ? null : parseGrams(form.grams);
  if (form.grams.trim() !== '' && grams === null) return { error: 'Grams must be more than 0' };
  return { name, barcode: form.barcode, ...eaten, calories: caloriesFollowMacros(form) ? null : eaten.calories, grams };
}
