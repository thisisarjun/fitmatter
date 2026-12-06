export type Product = { name?: string; carbs?: number; protein?: number; fat?: number };

function amount(value: unknown): number | undefined {
  if (value === null || value === '' || typeof value === 'boolean') return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

export function parseProduct(payload: unknown): Product | null {
  const data = payload as { status?: unknown; product?: { product_name?: unknown; nutriments?: Record<string, unknown> } } | null;
  if (!data || Number(data.status) !== 1 || !data.product) return null;
  const nutriments = data.product.nutriments ?? {};
  const name = typeof data.product.product_name === 'string' ? data.product.product_name.trim() : '';
  return {
    name: name || undefined,
    carbs: amount(nutriments.carbohydrates_100g),
    protein: amount(nutriments.proteins_100g),
    fat: amount(nutriments.fat_100g),
  };
}

export async function lookupProduct(barcode: string): Promise<Product | null | 'unavailable'> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=product_name,nutriments`,
      { signal: controller.signal, headers: { 'User-Agent': 'Fitmatter/0.1 (personal food log)' } },
    );
    if (res.status === 404) return null;
    if (!res.ok) return 'unavailable';
    return parseProduct(await res.json());
  } catch {
    return 'unavailable';
  } finally {
    clearTimeout(timer);
  }
}
