import assert from 'node:assert/strict';
import { test } from 'node:test';
import type Anthropic from '@anthropic-ai/sdk';
import { handle } from './index.ts';

const good = {
  found: true,
  name: 'Eggs on toast',
  carbs: 40,
  protein: 32,
  fat: 24,
  grams: 310,
  assumptions: '2 slices of toast',
};
const env = { APP_SECRET: 'shh', ANTHROPIC_API_KEY: 'key' };

function fake(reply: () => unknown = () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(good) }] })) {
  let calls = 0;
  const client = {
    messages: {
      create: async () => {
        calls += 1;
        return reply();
      },
    },
  } as unknown as Anthropic;
  return { client, calls: () => calls };
}

function post(body: string, auth?: string) {
  const headers: Record<string, string> = auth ? { Authorization: auth } : {};
  return new Request('https://x.test/estimate', { method: 'POST', headers, body });
}

test('rejects a missing or wrong secret without calling Claude', async () => {
  const { client, calls } = fake();
  const body = JSON.stringify({ note: 'toast' });
  assert.equal((await handle(post(body), env, client)).status, 401);
  assert.equal((await handle(post(body, 'Bearer nope'), env, client)).status, 401);
  assert.equal((await handle(post(body, 'Bearer undefined'), { ANTHROPIC_API_KEY: 'key' }, client)).status, 401);
  assert.equal(calls(), 0);
});

test('400 for no photo and no note, or a malformed body', async () => {
  const { client, calls } = fake();
  assert.equal((await handle(post('{}', 'Bearer shh'), env, client)).status, 400);
  assert.equal((await handle(post(JSON.stringify({ note: '  ' }), 'Bearer shh'), env, client)).status, 400);
  assert.equal((await handle(post('{broken', 'Bearer shh'), env, client)).status, 400);
  assert.equal(calls(), 0);
});

test('200 with the estimate, including found false', async () => {
  const { client } = fake();
  const res = await handle(post(JSON.stringify({ note: 'toast' }), 'Bearer shh'), env, client);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), good);

  const none = { ...good, found: false, name: '', carbs: 0, protein: 0, fat: 0, grams: null };
  const empty = fake(() => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(none) }] }));
  const res2 = await handle(post(JSON.stringify({ note: 'x' }), 'Bearer shh'), env, empty.client);
  assert.equal(res2.status, 200);
  assert.equal(((await res2.json()) as { found: boolean }).found, false);
});

test('502 when Claude throws or answers badly', async () => {
  const boom = fake(() => {
    throw new Error('down');
  });
  const bad = fake(() => ({ stop_reason: 'refusal', content: [] }));
  const req = () => post(JSON.stringify({ note: 'toast' }), 'Bearer shh');
  assert.equal((await handle(req(), env, boom.client)).status, 502);
  assert.equal((await handle(req(), env, bad.client)).status, 502);
});

test('404 for other paths', async () => {
  const { client } = fake();
  const req = new Request('https://x.test/other', { method: 'POST', headers: { Authorization: 'Bearer shh' }, body: '{}' });
  assert.equal((await handle(req, env, client)).status, 404);
});
