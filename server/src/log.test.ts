import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import type Anthropic from '@anthropic-ai/sdk';
import { handle } from './index.ts';
import { openTestD1 } from './testD1.ts';

const client = {} as Anthropic;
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
const goal = { calories: 1500, carbs: null, protein: null, fat: null };

async function setup() {
  const DB = openTestD1();
  await DB.prepare("INSERT INTO users (id, email, password_hash, password_salt, created_at) VALUES (1, 'jane@example.com', '', '', 0)").run();
  await DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at) VALUES (?, 1, 0)').bind(createHash('sha256').update('tok').digest('hex')).run();
  const env = { APP_SECRET: 'shh', ANTHROPIC_API_KEY: 'key', DB };
  const send = (path: string, body?: unknown, auth = 'Bearer tok') => {
    const headers: Record<string, string> = auth ? { Authorization: auth } : {};
    const request =
      body === undefined
        ? new Request(`https://x.test${path}`, { headers })
        : new Request(`https://x.test${path}`, {
            method: 'POST',
            headers,
            body: typeof body === 'string' ? body : JSON.stringify(body),
          });
    return handle(request, env, client);
  };
  const log = async () => (await send('/log')).json() as Promise<{ entries: unknown[]; goal: unknown; savedMeals: unknown[]; weights: unknown[] }>;
  const rows = async () => (await DB.prepare('SELECT uid, deleted FROM entries').all()).results.map((row) => ({ ...row }));
  return { send, log, rows };
}

test('upload then /log returns the same entry and goal; twice leaves one row', async () => {
  const { send, log, rows } = await setup();
  assert.equal((await send('/changes', { entries: [toast], deleted: [], goal })).status, 204);
  assert.equal((await send('/changes', { entries: [toast], deleted: [], goal })).status, 204);
  assert.deepEqual(await log(), { entries: [toast], goal, savedMeals: [], weights: [] });
  assert.equal((await rows()).length, 1);
});

test('editing replaces the fields', async () => {
  const { send, log } = await setup();
  await send('/changes', { entries: [toast], deleted: [] });
  const edited = { ...toast, name: 'Bagel', barcode: '123', grams: null, macros: { carbs: 1, protein: 2, fat: 3 } };
  await send('/changes', { entries: [edited], deleted: [] });
  assert.deepEqual((await log()).entries, [edited]);
});

test('keeps typed Calories and blank Macros', async () => {
  const { send, log } = await setup();
  const snack = { ...toast, calories: 250, macros: { carbs: null, protein: null, fat: null } };
  assert.equal((await send('/changes', { entries: [snack], deleted: [] })).status, 204);
  assert.deepEqual((await log()).entries, [snack]);
});

test('an upload from an app without Calories still saves', async () => {
  const { send, log } = await setup();
  const { calories, ...old } = toast;
  assert.equal((await send('/changes', { entries: [old], deleted: [] })).status, 204);
  assert.deepEqual((await log()).entries, [toast]);
});

test('deleting hides the entry but keeps the row', async () => {
  const { send, log, rows } = await setup();
  await send('/changes', { entries: [toast], deleted: [] });
  await send('/changes', { entries: [], deleted: ['u-1'] });
  assert.deepEqual((await log()).entries, []);
  assert.deepEqual(await rows(), [{ uid: 'u-1', deleted: 1 }]);
});

test('upload, delete, then the same upload again stays deleted', async () => {
  const { send, log } = await setup();
  await send('/changes', { entries: [toast], deleted: [] });
  await send('/changes', { entries: [], deleted: ['u-1'] });
  await send('/changes', { entries: [toast], deleted: [] });
  assert.deepEqual((await log()).entries, []);
});

test('deleting an unseen uid blocks a later upload', async () => {
  const { send, log, rows } = await setup();
  await send('/changes', { entries: [], deleted: ['u-1'] });
  assert.deepEqual(await rows(), [{ uid: 'u-1', deleted: 1 }]);
  await send('/changes', { entries: [toast], deleted: [] });
  assert.deepEqual((await log()).entries, []);
});

test('a uid in both entries and deleted ends up deleted', async () => {
  const { send, log } = await setup();
  await send('/changes', { entries: [toast], deleted: ['u-1'] });
  assert.deepEqual((await log()).entries, []);
});

test('missing goal keeps it, null clears it', async () => {
  const { send, log } = await setup();
  await send('/changes', { entries: [], deleted: [], goal });
  await send('/changes', { entries: [], deleted: [] });
  assert.deepEqual((await log()).goal, goal);
  await send('/changes', { entries: [], deleted: [], goal: null });
  assert.equal((await log()).goal, null);
});

test('a goal with only Macros, from an older app, gets its Calories', async () => {
  const { send, log } = await setup();
  await send('/changes', { entries: [], deleted: [], goal: { carbs: 200, protein: 150, fat: 70 } });
  assert.deepEqual((await log()).goal, { calories: 2030, carbs: 200, protein: 150, fat: 70 });
});

test('/log lists live entries by created_at, ties by insertion', async () => {
  const { send, log } = await setup();
  const a = { ...toast, uid: 'a', createdAt: 5 };
  const b = { ...toast, uid: 'b', createdAt: 5 };
  const c = { ...toast, uid: 'c', createdAt: 1 };
  await send('/changes', { entries: [a, b, c], deleted: [] });
  assert.deepEqual((await log()).entries, [c, a, b]);
});

test('one bad entry or any wrong shape is 400 and nothing is saved', async () => {
  const { send, log, rows } = await setup();
  const bad = [
    { entries: [toast, { ...toast, uid: 'u-2', meal: 'brunch' }], deleted: [] },
    { entries: [{ ...toast, uid: '  ' }], deleted: [] },
    { entries: [{ ...toast, day: '2026-02-30' }], deleted: [] },
    { entries: [{ ...toast, name: ' ' }], deleted: [] },
    { entries: [{ ...toast, grams: 0 }], deleted: [] },
    { entries: [{ ...toast, macros: { carbs: -1, protein: 0, fat: 0 } }], deleted: [] },
    { entries: [{ ...toast, calories: -1 }], deleted: [] },
    { entries: [toast], deleted: [''] },
    { entries: [toast], deleted: 'u-1' },
    { entries: [toast], deleted: [], goal: { carbs: 1 } },
    { entries: [toast], deleted: [], goal: { calories: 1500, carbs: 1, protein: null, fat: null } },
    { entries: [toast], deleted: [], goal: { calories: 0, carbs: null, protein: null, fat: null } },
    { entries: toast, deleted: [] },
    '{broken',
    'null',
  ];
  for (const body of bad) assert.equal((await send('/changes', body)).status, 400);
  assert.deepEqual(await rows(), []);
  assert.deepEqual(await log(), { entries: [], goal: null, savedMeals: [], weights: [] });
});

test('both routes need a signed-in session, the app secret is not enough', async () => {
  const { send } = await setup();
  assert.equal((await send('/log', undefined, '')).status, 401);
  assert.equal((await send('/changes', { entries: [], deleted: [] }, '')).status, 401);
  assert.equal((await send('/log', undefined, 'Bearer nope')).status, 401);
  assert.equal((await send('/log', undefined, 'Bearer shh')).status, 401);
  assert.equal((await send('/changes', { entries: [], deleted: [] }, 'Bearer shh')).status, 401);
});

const lunch = {
  uid: 'm-1',
  name: 'Usual lunch',
  createdAt: 500,
  items: [
    { uid: 'i-1', name: 'Oats', barcode: '123', calories: null, macros: { carbs: 20, protein: 10, fat: 5 }, grams: 40 },
    { uid: 'i-2', name: 'Milk', barcode: null, calories: 90, macros: { carbs: null, protein: 7, fat: 4 }, grams: null },
  ],
};

test('a Saved meal uploads and /log returns it with its items in order; twice leaves one', async () => {
  const { send, log } = await setup();
  assert.equal((await send('/changes', { entries: [], deleted: [], savedMeals: [lunch], deletedSavedMeals: [] })).status, 204);
  assert.equal((await send('/changes', { entries: [], deleted: [], savedMeals: [lunch], deletedSavedMeals: [] })).status, 204);
  assert.deepEqual((await log()).savedMeals, [lunch]);
});

test('a re-uploaded Saved meal replaces its items', async () => {
  const { send, log } = await setup();
  await send('/changes', { entries: [], deleted: [], savedMeals: [lunch] });
  const trimmed = { ...lunch, name: 'Light lunch', items: [lunch.items[1]] };
  await send('/changes', { entries: [], deleted: [], savedMeals: [trimmed] });
  assert.deepEqual((await log()).savedMeals, [trimmed]);
});

test('a deleted Saved meal leaves /log, even when its delete comes first', async () => {
  const { send, log } = await setup();
  await send('/changes', { entries: [], deleted: [], savedMeals: [lunch] });
  await send('/changes', { entries: [], deleted: [], deletedSavedMeals: ['m-1'] });
  assert.deepEqual((await log()).savedMeals, []);
  await send('/changes', { entries: [], deleted: [], deletedSavedMeals: ['m-2'] });
  await send('/changes', { entries: [], deleted: [], savedMeals: [{ ...lunch, uid: 'm-2' }] });
  assert.deepEqual((await log()).savedMeals, []);
});

test('an app that sends no Saved meals still works and keeps the ones already saved', async () => {
  const { send, log } = await setup();
  await send('/changes', { entries: [], deleted: [], savedMeals: [lunch] });
  assert.equal((await send('/changes', { entries: [toast], deleted: [] })).status, 204);
  assert.deepEqual(await log(), { entries: [toast], goal: null, savedMeals: [lunch], weights: [] });
});

test('a bad Saved meal is 400 and nothing is saved', async () => {
  const { send, log } = await setup();
  const bad = [
    { savedMeals: [lunch, { ...lunch, uid: 'm-2', name: ' ' }] },
    { savedMeals: [{ ...lunch, uid: '' }] },
    { savedMeals: [{ ...lunch, items: [{ ...lunch.items[0], grams: 0 }] }] },
    { savedMeals: [{ ...lunch, items: [{ ...lunch.items[0], macros: { carbs: -1, protein: 0, fat: 0 } }] }] },
    { savedMeals: [{ ...lunch, items: 'oats' }] },
    { savedMeals: lunch },
    { deletedSavedMeals: [''] },
    { deletedSavedMeals: 'm-1' },
  ];
  for (const extra of bad) assert.equal((await send('/changes', { entries: [toast], deleted: [], ...extra })).status, 400);
  assert.deepEqual(await log(), { entries: [], goal: null, savedMeals: [], weights: [] });
});

const monday = { uid: 'w-1', day: '2026-12-07', kg: 70.5 };

test('a weight uploads, reads back, is replaced by uid and by day, and twice leaves one row', async () => {
  const { send, log } = await setup();
  await send('/changes', { entries: [], deleted: [], weights: [monday] });
  await send('/changes', { entries: [], deleted: [], weights: [monday] });
  assert.deepEqual((await log()).weights, [monday]);
  await send('/changes', { entries: [], deleted: [], weights: [{ ...monday, kg: 69.9 }] });
  assert.deepEqual((await log()).weights, [{ ...monday, kg: 69.9 }]);
  const phone = { uid: 'w-2', day: '2026-12-07', kg: 71 };
  await send('/changes', { entries: [], deleted: [], weights: [phone] });
  assert.deepEqual((await log()).weights, [phone]);
});

test('a deleted weight leaves the log and stays deleted when uploaded late', async () => {
  const { send, log } = await setup();
  await send('/changes', { entries: [], deleted: [], weights: [monday] });
  await send('/changes', { entries: [], deleted: [], deletedWeights: ['w-1'] });
  assert.deepEqual((await log()).weights, []);
  await send('/changes', { entries: [], deleted: [], deletedWeights: ['w-9'] });
  await send('/changes', { entries: [], deleted: [], weights: [{ ...monday, uid: 'w-9' }] });
  assert.deepEqual((await log()).weights, []);
});

test('an app that sends no weights still works and keeps the ones already saved', async () => {
  const { send, log } = await setup();
  await send('/changes', { entries: [], deleted: [], weights: [monday] });
  assert.equal((await send('/changes', { entries: [toast], deleted: [] })).status, 204);
  assert.deepEqual((await log()).weights, [monday]);
});

test('a bad weight is 400 and nothing is saved', async () => {
  const { send, log } = await setup();
  const bad = [
    { weights: [monday, { ...monday, uid: 'w-2', kg: 0 }] },
    { weights: [{ ...monday, uid: '' }] },
    { weights: [{ ...monday, day: '2026-13-40' }] },
    { weights: [{ ...monday, kg: 1000 }] },
    { weights: [{ ...monday, kg: '70' }] },
    { weights: monday },
    { deletedWeights: [''] },
    { deletedWeights: 'w-1' },
  ];
  for (const extra of bad) assert.equal((await send('/changes', { entries: [toast], deleted: [], ...extra })).status, 400);
  assert.deepEqual(await log(), { entries: [], goal: null, savedMeals: [], weights: [] });
});
