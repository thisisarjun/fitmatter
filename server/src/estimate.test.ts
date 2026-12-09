import assert from 'node:assert/strict';
import { test } from 'node:test';
import type Anthropic from '@anthropic-ai/sdk';
import { estimate, parseEstimate } from './estimate.ts';

const good = {
  found: true,
  name: 'Eggs on toast',
  carbs: 40,
  protein: 32,
  fat: 24,
  grams: 310,
  assumptions: '2 slices of toast',
};

function message(body: unknown, stopReason = 'end_turn') {
  return {
    stop_reason: stopReason,
    content: [
      { type: 'thinking', thinking: 'hmm', signature: 'sig' },
      { type: 'text', text: typeof body === 'string' ? body : JSON.stringify(body) },
    ],
  } as unknown as Anthropic.Message;
}

test('parseEstimate reads the text block after a thinking block', () => {
  assert.deepEqual(parseEstimate(message(good)), good);
});

test('parseEstimate turns grams 0 into null', () => {
  assert.equal(parseEstimate(message({ ...good, grams: 0 }))?.grams, null);
});

test('parseEstimate accepts found false', () => {
  const none = { ...good, found: false, name: '', carbs: 0, protein: 0, fat: 0, grams: null };
  assert.equal(parseEstimate(message(none))?.found, false);
});

test('parseEstimate rejects bad answers', () => {
  const { protein: _, ...missingMacro } = good;
  assert.equal(parseEstimate(message(good, 'refusal')), null);
  assert.equal(parseEstimate(message(good, 'max_tokens')), null);
  assert.equal(parseEstimate(message('{broken')), null);
  assert.equal(parseEstimate(message('null')), null);
  assert.equal(parseEstimate(message(missingMacro)), null);
  assert.equal(parseEstimate(message({ ...good, carbs: -1 })), null);
  assert.equal(parseEstimate(message({ ...good, name: '  ' })), null);
});

test('estimate sends model, effort, and one image block per photo', async () => {
  const calls: Anthropic.MessageCreateParamsNonStreaming[] = [];
  const client = {
    messages: {
      create: async (params: Anthropic.MessageCreateParamsNonStreaming) => {
        calls.push(params);
        return message(good);
      },
    },
  } as unknown as Anthropic;

  await estimate({ photos: [], note: 'lean over' }, client);
  await estimate({ photos: ['AAAA', 'BBBB'] }, client);
  await estimate({ photos: [], note: 'x' }, client, 'other-model');

  const blocks = (i: number) => (calls[i].messages[0].content as Anthropic.ContentBlockParam[]).map((b) => b.type);
  assert.equal(calls[0].model, 'claude-opus-5-5');
  assert.equal(calls[0].output_config?.effort, 'low');
  assert.equal(calls[2].model, 'other-model');
  assert.equal(calls[0].output_config?.format?.type, 'json_schema');
  assert.deepEqual(calls[0].messages[0].content, [{ type: 'text', text: 'lean over' }]);
  assert.deepEqual(blocks(0), ['text']);
  assert.deepEqual(blocks(1), ['image', 'image', 'text']);
  const images = (calls[1].messages[0].content as Anthropic.ImageBlockParam[]).slice(0, 2);
  assert.deepEqual(
    images.map((image) => image.source),
    [
      { type: 'base64', media_type: 'image/jpeg', data: 'AAAA' },
      { type: 'base64', media_type: 'image/jpeg', data: 'BBBB' },
    ],
  );
});
