import * as SecureStore from 'expo-secure-store';

export class NotSetUp extends Error {}

export const TOKEN_KEY = 'session-token';

export async function callBackend(
  path: string,
  init: { method: 'GET' | 'POST'; body?: unknown; signal: AbortSignal; signedIn?: boolean; guestOk?: boolean },
): Promise<Response> {
  const url = process.env.EXPO_PUBLIC_BACKEND_URL;
  if (!url) throw new NotSetUp('Backend URL is missing');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (init.signedIn !== false) {
    const session = await SecureStore.getItemAsync(TOKEN_KEY);
    const token = session ?? (init.guestOk ? process.env.EXPO_PUBLIC_BACKEND_SECRET : undefined);
    if (!token) throw new NotSetUp('Not signed in');
    headers.Authorization = `Bearer ${token}`;
  }
  return fetch(`${url}${path}`, {
    method: init.method,
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: init.signal,
  });
}
