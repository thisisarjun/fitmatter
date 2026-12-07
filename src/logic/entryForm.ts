import { calories, Macros } from './macros';
import { nonNegative, parseGrams } from './validate';

export type Filling = { name?: string; barcode: string | null; macros: Partial<Macros>; grams: number | null };

export type EntryForm = {
  name: string;
  carbs: string;
  protein: string;
  fat: string;
  grams: string;
  barcode: string | null;
  base: { macros: Partial<Macros>; grams: number } | null;
  picked: boolean;
};

export type FormField = 'name' | 'carbs' | 'protein' | 'fat' | 'grams';

const MACRO_KEYS = ['carbs', 'protein', 'fat'] as const;

export const emptyForm: EntryForm = {
  name: '',
  carbs: '',
  protein: '',
  fat: '',
  grams: '',
  barcode: null,
  base: null,
  picked: false,
};

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

function typedMacros(form: EntryForm): Partial<Macros> {
  const macros: Partial<Macros> = {};
  for (const key of MACRO_KEYS) {
    const value = nonNegative(form[key]);
    if (value !== null) macros[key] = value;
  }
  return macros;
}

export function fillForm(filling: Filling, picked = false): EntryForm {
  const form: EntryForm = {
    ...emptyForm,
    name: filling.name ?? '',
    grams: filling.grams === null ? '' : String(filling.grams),
    barcode: filling.barcode,
    base: filling.grams === null ? null : { macros: filling.macros, grams: filling.grams },
    picked,
  };
  for (const key of MACRO_KEYS) {
    const value = filling.macros[key];
    if (value !== undefined) form[key] = String(round(value));
  }
  return form;
}

export function mergeLookup(form: EntryForm, filling: Filling): EntryForm {
  const merged: EntryForm = {
    ...form,
    name: filling.name ?? form.name,
    grams: filling.grams === null ? form.grams : String(filling.grams),
    barcode: filling.barcode,
    picked: false,
  };
  for (const key of MACRO_KEYS) {
    const value = filling.macros[key];
    if (value !== undefined) merged[key] = String(round(value));
  }
  const grams = parseGrams(merged.grams);
  return { ...merged, base: grams === null ? null : { macros: typedMacros(merged), grams } };
}

export function changeField(form: EntryForm, field: FormField, text: string): EntryForm {
  const next = { ...form, [field]: text };
  if (field === 'name') return form.picked ? { ...next, barcode: null } : next;
  if (field !== 'grams') {
    const grams = parseGrams(next.grams);
    return { ...next, base: grams === null ? null : { macros: typedMacros(next), grams } };
  }
  const grams = parseGrams(text);
  if (!next.base || grams === null) return next;
  for (const key of MACRO_KEYS) {
    const value = next.base.macros[key];
    if (value !== undefined) next[key] = String(round((value * grams) / next.base.grams));
  }
  return next;
}

export function setBarcode(form: EntryForm, barcode: string): EntryForm {
  return { ...form, barcode };
}

export function liveCalories(form: EntryForm): number {
  const { carbs = 0, protein = 0, fat = 0 } = typedMacros(form);
  return Math.round(calories({ carbs, protein, fat }));
}

export function parseEntryForm(
  form: EntryForm,
): { name: string; barcode: string | null; macros: Macros; grams: number | null } | { error: string } {
  const name = form.name.trim();
  if (!name) return { error: 'Name is required' };
  const values = MACRO_KEYS.map((key) => (form[key].trim() === '' ? 0 : nonNegative(form[key])));
  const [carbs, protein, fat] = values;
  if (carbs === null || protein === null || fat === null) {
    return { error: 'Macros must be numbers of 0 or more' };
  }
  if (carbs + protein + fat === 0) return { error: 'Enter at least one Macro' };
  const grams = form.grams.trim() === '' ? null : parseGrams(form.grams);
  if (form.grams.trim() !== '' && grams === null) return { error: 'Grams must be more than 0' };
  return { name, barcode: form.barcode, macros: { carbs, protein, fat }, grams };
}
