import * as SecureStore from 'expo-secure-store';
import { callBackend, TOKEN_KEY } from './backend';

const EMAIL_KEY = 'account-email';
const TIMEOUT_MS = 30000;

export type Account = { email: string; token: string };
type AuthResult = Account | 'wrong' | 'not-invited' | 'exists' | 'short' | 'no-connection' | 'failed';

const failures: Record<number, AuthResult> = { 401: 'wrong', 403: 'not-invited', 409: 'exists', 400: 'short' };

export async function getAccount(): Promise<Account | null> {
  const [token, email] = await Promise.all([SecureStore.getItemAsync(TOKEN_KEY), SecureStore.getItemAsync(EMAIL_KEY)]);
  return token && email ? { email, token } : null;
}

export async function authenticate(kind: 'signin' | 'signup', email: string, password: string): Promise<AuthResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await callBackend(`/${kind}`, { method: 'POST', body: { email, password }, signal: controller.signal, signedIn: false });
    if (res.status !== 200) return failures[res.status] ?? 'failed';
    const { token } = (await res.json()) as { token?: unknown };
    if (typeof token !== 'string') return 'failed';
    const account = { email: email.trim().toLowerCase(), token };
    await SecureStore.setItemAsync(TOKEN_KEY, account.token);
    await SecureStore.setItemAsync(EMAIL_KEY, account.email);
    return account;
  } catch {
    return controller.signal.aborted ? 'failed' : 'no-connection';
  } finally {
    clearTimeout(timer);
  }
}

export async function forgetAccount() {
  try {
    await callBackend('/signout', { method: 'POST', signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {}
  await SecureStore.deleteItemAsync(TOKEN_KEY);
  await SecureStore.deleteItemAsync(EMAIL_KEY);
}

