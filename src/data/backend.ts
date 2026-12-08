export class NotSetUp extends Error {}

export async function callBackend(
  path: string,
  init: { method: 'GET' | 'POST'; body?: unknown; signal: AbortSignal },
): Promise<Response> {
  const url = process.env.EXPO_PUBLIC_BACKEND_URL;
  const secret = process.env.EXPO_PUBLIC_BACKEND_SECRET;
  if (!url || !secret) throw new NotSetUp('Backend variables are missing');
  return fetch(`${url}${path}`, {
    method: init.method,
    headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: init.signal,
  });
}
