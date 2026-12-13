export function nonNegative(text: string): number | null {
  const value = Number(text.trim().replace(',', '.'));
  return text.trim() !== '' && Number.isFinite(value) && value >= 0 ? value : null;
}

export function parseGrams(text: string): number | null {
  const grams = nonNegative(text);
  return grams !== null && grams > 0 ? grams : null;
}

export function parseWeight(text: string): { kg: number } | { error: string } {
  const value = Number(text.trim().replace(',', '.'));
  if (text.trim() === '' || !Number.isFinite(value)) return { error: 'Enter a weight in kg' };
  const kg = Math.round(value * 10) / 10;
  if (kg < 20 || kg > 400) return { error: 'Enter a weight between 20 and 400 kg' };
  return { kg };
}
