import assert from 'node:assert/strict';
import { test } from 'node:test';
import type Anthropic from '@anthropic-ai/sdk';
import { hashPassword, ITERATIONS } from './accounts.ts';
import { handle } from './index.ts';
import { openTestD1 } from './testD1.ts';

const client = {} as Anthropic;
const jane = { email: 'jane@example.com', password: 'correct horse' };
const john = { email: 'john@example.com', password: 'battery staple' };
const toast = {
  uid: 'u-1',
  name: 'Toast',
  barcode: null,
  calories: null,
  macros: { carbs: 30, protein: 5, fat: 2 },
  grams: 60,
  meal: 'breakfast',
  day: '2026-12-08',
  createdAt: 1000,
};

function setup() {
  const DB = openTestD1();
  const env = { APP_SECRET: 'shh', ALLOWED_EMAILS: 'Jane@Example.com, john@example.com', ANTHROPIC_API_KEY: 'key', DB };
  const send = (method: string, path: string, body?: unknown, token?: string) => {
    const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
    return handle(new Request(`https://x.test${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env, client);
  };
  const tokenOf = async (res: Response) => ((await res.json()) as { token: string }).token;
  const log = async (token: string) => (await send('GET', '/log', undefined, token)).json() as Promise<{ entries: unknown[]; goal: unknown; savedMeals: unknown[]; weights: unknown[] }>;
  return { send, tokenOf, log, DB };
}

test('an invited email signs up, any case and spacing, and gets a working session', async () => {
  const { send, tokenOf, log } = setup();
  const res = await send('POST', '/signup', { email: '  JANE@example.com ', password: jane.password });
  assert.equal(res.status, 200);
  assert.deepEqual(await log(await tokenOf(res)), { entries: [], goal: null, savedMeals: [], weights: [] });
});

test('sign-up refuses an uninvited email, a short password, a second account and a bad body', async () => {
  const { send } = setup();
  assert.equal((await send('POST', '/signup', { email: 'stranger@example.com', password: jane.password })).status, 403);
  assert.equal((await send('POST', '/signup', { email: jane.email, password: 'short' })).status, 400);
  assert.equal((await send('POST', '/signup', jane)).status, 200);
  assert.equal((await send('POST', '/signup', jane)).status, 409);
  assert.equal((await send('POST', '/signup', { email: jane.email })).status, 400);
});

test('sign-in needs the right password and an existing email', async () => {
  const { send } = setup();
  await send('POST', '/signup', jane);
  assert.equal((await send('POST', '/signin', jane)).status, 200);
  assert.equal((await send('POST', '/signin', { ...jane, password: 'wrong password' })).status, 401);
  assert.equal((await send('POST', '/signin', john)).status, 401);
});

test('each person sees only their own log', async () => {
  const { send, tokenOf, log } = setup();
  const janeToken = await tokenOf(await send('POST', '/signup', jane));
  const johnToken = await tokenOf(await send('POST', '/signup', john));
  const goal = { calories: 1800, carbs: null, protein: null, fat: null };

  await send('POST', '/changes', { entries: [toast], deleted: [], goal }, janeToken);
  await send('POST', '/changes', { entries: [{ ...toast, name: 'Rice' }], deleted: [] }, johnToken);

  assert.deepEqual(await log(janeToken), { entries: [toast], goal, savedMeals: [], weights: [] });
  assert.deepEqual(await log(johnToken), { entries: [{ ...toast, name: 'Rice' }], goal: null, savedMeals: [], weights: [] });
});

test('sign-out ends that session only', async () => {
  const { send, tokenOf } = setup();
  const first = await tokenOf(await send('POST', '/signup', jane));
  const second = await tokenOf(await send('POST', '/signin', jane));

  assert.equal((await send('POST', '/signout', undefined, first)).status, 204);

  assert.equal((await send('GET', '/log', undefined, first)).status, 401);
  assert.equal((await send('GET', '/log', undefined, second)).status, 200);
});

test('a password hashed with the old iteration count still signs in and is moved to the new count', async () => {
  const { send, DB } = setup();
  const salt = 'ab'.repeat(16);
  const oldHash = await hashPassword(jane.password, salt, 100_000);
  await DB.prepare('INSERT INTO users (email, password_hash, password_salt, password_iterations, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(jane.email, oldHash, salt, 100_000, 0)
    .run();

  assert.equal((await send('POST', '/signin', { ...jane, password: 'wrong password' })).status, 401);
  assert.equal((await send('POST', '/signin', jane)).status, 200);

  const row = await DB.prepare('SELECT password_iterations AS iterations FROM users WHERE email = ?').bind(jane.email).first();
  assert.deepEqual({ ...row }, { iterations: ITERATIONS });
  assert.equal((await send('POST', '/signin', jane)).status, 200);
});

test('each person sees only their own Saved meals', async () => {
  const { send, tokenOf, log } = setup();
  const janeToken = await tokenOf(await send('POST', '/signup', jane));
  const johnToken = await tokenOf(await send('POST', '/signup', john));
  const meal = { uid: 'm-1', name: 'Usual', createdAt: 1, items: [{ uid: 'i-1', name: 'Rice', barcode: null, calories: null, macros: { carbs: 1, protein: 1, fat: 1 }, grams: 50 }] };

  await send('POST', '/changes', { entries: [], deleted: [], savedMeals: [meal] }, janeToken);
  await send('POST', '/changes', { entries: [], deleted: [], savedMeals: [{ ...meal, name: 'Other', items: [{ ...meal.items[0], name: 'Beans' }] }] }, johnToken);
  await send('POST', '/changes', { entries: [], deleted: [], deletedSavedMeals: ['m-1'] }, johnToken);

  assert.deepEqual((await log(janeToken)).savedMeals, [meal]);
  assert.deepEqual((await log(johnToken)).savedMeals, []);
});

test('each person sees only their own weights', async () => {
  const { send, tokenOf, log } = setup();
  const janeToken = await tokenOf(await send('POST', '/signup', jane));
  const johnToken = await tokenOf(await send('POST', '/signup', john));
  const weight = { uid: 'w-1', day: '2026-12-08', kg: 70.5 };

  await send('POST', '/changes', { entries: [], deleted: [], weights: [weight] }, janeToken);
  await send('POST', '/changes', { entries: [], deleted: [], weights: [{ ...weight, kg: 80 }] }, johnToken);
  await send('POST', '/changes', { entries: [], deleted: [], deletedWeights: ['w-1'] }, johnToken);

  assert.deepEqual((await log(janeToken)).weights, [weight]);
  assert.deepEqual((await log(johnToken)).weights, []);
});
