import { Filling } from '../logic/entryForm';
import { callBackend, NotSetUp } from './backend';

type Estimated = { filling: Filling & { name: string }; assumptions: string };

const TIMEOUT_MS = 60000;

function isAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function parseEstimate(payload: unknown): Estimated | 'no-food' | null {
  const data = payload as Record<string, unknown> | null;
  if (!data || typeof data.found !== 'boolean') return null;
  if (!data.found) return 'no-food';
  const { name, carbs, protein, fat, grams, assumptions } = data;
  const gramsValid = grams === null || (isAmount(grams) && grams > 0);
  if (typeof name !== 'string' || !name.trim() || !isAmount(carbs) || !isAmount(protein) || !isAmount(fat) || !gramsValid) return null;
  return {
    filling: { name: name.trim(), barcode: null, macros: { carbs, protein, fat }, grams: grams as number | null },
    assumptions: typeof assumptions === 'string' ? assumptions.trim() : '',
  };
}

export async function requestEstimate(
  input: { photos: string[]; note?: string },
  signal: AbortSignal,
): Promise<Estimated | 'no-food' | 'no-connection' | 'signed-out' | 'failed' | 'canceled'> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal.addEventListener('abort', abort);
  const timer = setTimeout(abort, TIMEOUT_MS);
  try {
    const res = await callBackend('/estimate', { method: 'POST', body: input, signal: controller.signal });
    if (signal.aborted) return 'canceled';
    if (res.status === 401) return 'signed-out';
    if (res.status !== 200) return 'failed';
    const body = await res.json().catch(() => null);
    if (signal.aborted) return 'canceled';
    return parseEstimate(body) ?? 'failed';
  } catch (error) {
    if (signal.aborted) return 'canceled';
    if (error instanceof NotSetUp) return process.env.EXPO_PUBLIC_BACKEND_URL ? 'signed-out' : 'failed';
    return controller.signal.aborted ? 'failed' : 'no-connection';
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
  }
}
