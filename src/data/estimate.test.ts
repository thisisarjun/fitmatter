import { requestEstimate } from './estimate';

const found = { found: true, name: 'Eggs on toast', carbs: 40, protein: 32, fat: 24, grams: 310, assumptions: '2 eggs, 1 slice' };
const original = { fetch: global.fetch, url: process.env.EXPO_PUBLIC_BACKEND_URL, secret: process.env.EXPO_PUBLIC_BACKEND_SECRET };

function reply(status: number, body: unknown) {
  return { status, ok: status === 200, json: async () => body } as Response;
}

function mockFetch(handler: (init: RequestInit) => Promise<Response>) {
  const mock = jest.fn((_url: string, init: RequestInit) => handler(init));
  global.fetch = mock as unknown as typeof fetch;
  return mock;
}

function rejectOnAbort(signal: AbortSignal | null | undefined): Promise<never> {
  return new Promise((_, reject) => {
    if (signal?.aborted) reject(new Error('aborted'));
    signal?.addEventListener('abort', () => reject(new Error('aborted')));
  });
}

beforeEach(() => {
  process.env.EXPO_PUBLIC_BACKEND_URL = 'https://backend.example.com';
  process.env.EXPO_PUBLIC_BACKEND_SECRET = 'app-secret';
  require('expo-secure-store').setItemAsync('session-token', 'secret');
});

afterEach(() => {
  jest.useRealTimers();
  global.fetch = original.fetch;
  process.env.EXPO_PUBLIC_BACKEND_URL = original.url;
  process.env.EXPO_PUBLIC_BACKEND_SECRET = original.secret;
});

describe('requestEstimate', () => {
  it('returns the filling and assumptions on a found estimate', async () => {
    const mock = mockFetch(async () => reply(200, found));
    const result = await requestEstimate({ photos: [], note: 'eggs on toast' }, new AbortController().signal);
    expect(result).toEqual({
      filling: { name: 'Eggs on toast', barcode: null, macros: { carbs: 40, protein: 32, fat: 24 }, grams: 310 },
      assumptions: '2 eggs, 1 slice',
    });
    const [url, init] = mock.mock.calls[0];
    expect(url).toBe('https://backend.example.com/estimate');
    expect(init).toMatchObject({ method: 'POST', headers: { Authorization: 'Bearer secret' }, body: JSON.stringify({ photos: [], note: 'eggs on toast' }) });
  });

  it('keeps grams null when the estimate has none', async () => {
    mockFetch(async () => reply(200, { ...found, grams: null }));
    const result = await requestEstimate({ photos: [], note: 'x' }, new AbortController().signal);
    expect(result).toMatchObject({ filling: { grams: null } });
  });

  it('says no-food when nothing was found', async () => {
    mockFetch(async () => reply(200, { found: false }));
    expect(await requestEstimate({ photos: [], note: 'x' }, new AbortController().signal)).toBe('no-food');
  });

  it('says no-connection when fetch rejects', async () => {
    mockFetch(async () => Promise.reject(new TypeError('Network request failed')));
    expect(await requestEstimate({ photos: [], note: 'x' }, new AbortController().signal)).toBe('no-connection');
  });

  it('works signed out, using the app secret', async () => {
    await require('expo-secure-store').deleteItemAsync('session-token');
    const mock = mockFetch(async () => reply(200, found));
    expect(await requestEstimate({ photos: [], note: 'x' }, new AbortController().signal)).toMatchObject({ filling: { name: 'Eggs on toast' } });
    expect(mock.mock.calls[0][1]).toMatchObject({ headers: { Authorization: 'Bearer app-secret' } });
  });

  it('fails on a 401, or signed out without an app secret', async () => {
    mockFetch(async () => reply(401, {}));
    expect(await requestEstimate({ photos: [], note: 'x' }, new AbortController().signal)).toBe('failed');
    await require('expo-secure-store').deleteItemAsync('session-token');
    delete process.env.EXPO_PUBLIC_BACKEND_SECRET;
    expect(await requestEstimate({ photos: [], note: 'x' }, new AbortController().signal)).toBe('failed');
  });

  it.each([
    ['502', reply(502, {})],
    ['a wrongly shaped 200', reply(200, { found: true, name: 'X', carbs: 'lots' })],
  ])('fails on %s', async (_, response) => {
    mockFetch(async () => response);
    expect(await requestEstimate({ photos: [], note: 'x' }, new AbortController().signal)).toBe('failed');
  });

  it('fails without calling when the backend URL is missing', async () => {
    delete process.env.EXPO_PUBLIC_BACKEND_URL;
    const mock = mockFetch(async () => reply(200, found));
    expect(await requestEstimate({ photos: [], note: 'x' }, new AbortController().signal)).toBe('failed');
    expect(mock).not.toHaveBeenCalled();
  });

  it('is canceled when the caller aborts before the response', async () => {
    mockFetch((init) => rejectOnAbort(init.signal));
    const caller = new AbortController();
    const pending = requestEstimate({ photos: [], note: 'x' }, caller.signal);
    caller.abort();
    expect(await pending).toBe('canceled');
  });

  it('is canceled when the caller aborts after the response has begun', async () => {
    const caller = new AbortController();
    mockFetch(async () => ({ status: 200, ok: true, json: async () => { caller.abort(); return found; } }) as Response);
    expect(await requestEstimate({ photos: [], note: 'x' }, caller.signal)).toBe('canceled');
  });

  it('fails after 60 seconds', async () => {
    jest.useFakeTimers();
    mockFetch((init) => rejectOnAbort(init.signal));
    const pending = requestEstimate({ photos: [], note: 'x' }, new AbortController().signal);
    await jest.advanceTimersByTimeAsync(60000);
    expect(await pending).toBe('failed');
  });
});
