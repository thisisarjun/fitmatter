export function nonNegative(text: string): number | null {
  const value = Number(text.trim().replace(',', '.'));
  return text.trim() !== '' && Number.isFinite(value) && value >= 0 ? value : null;
}

export function parseGrams(text: string): number | null {
  const grams = nonNegative(text);
  return grams !== null && grams > 0 ? grams : null;
}
