import { lookupProduct, parseProduct } from './openFoodFacts';

describe('parseProduct', () => {
  it('parses a full hit', () => {
    const payload = {
      status: 1,
      product: { product_name: ' Oat Bar ', nutriments: { carbohydrates_100g: 60, proteins_100g: 8.5, fat_100g: 12 } },
    };
    expect(parseProduct(payload)).toEqual({ name: 'Oat Bar', carbs: 60, protein: 8.5, fat: 12 });
  });

  it('leaves a missing macro undefined, not 0', () => {
    const payload = { status: 1, product: { product_name: 'Jam', nutriments: { carbohydrates_100g: 65, fat_100g: 0 } } };
    expect(parseProduct(payload)).toEqual({ name: 'Jam', carbs: 65, protein: undefined, fat: 0 });
  });

  it('returns null when not found', () => {
    expect(parseProduct({ status: 0, status_verbose: 'product not found' })).toBeNull();
  });

  it('returns null for garbage payloads', () => {
    expect(parseProduct(null)).toBeNull();
    expect(parseProduct('nope')).toBeNull();
    expect(parseProduct({ status: 1 })).toBeNull();
  });

  it('handles missing or garbage nutriments', () => {
    expect(parseProduct({ status: 1, product: { product_name: 'X' } })).toEqual({
      name: 'X',
      carbs: undefined,
      protein: undefined,
      fat: undefined,
    });
    const payload = { status: 1, product: { nutriments: { carbohydrates_100g: 'abc', proteins_100g: null, fat_100g: -3 } } };
    expect(parseProduct(payload)).toEqual({ name: undefined, carbs: undefined, protein: undefined, fat: undefined });
  });

  it('rounds float noise to 1 decimal', () => {
    const payload = { status: 1, product: { nutriments: { carbohydrates_100g: 6.300000190734863, proteins_100g: '2.449999', fat_100g: 0 } } };
    expect(parseProduct(payload)).toEqual({ name: undefined, carbs: 6.3, protein: 2.4, fat: 0 });
  });

  it('leaves blank strings and arrays undefined, not 0', () => {
    const payload = { status: 1, product: { nutriments: { carbohydrates_100g: ' ', proteins_100g: [], fat_100g: true } } };
    expect(parseProduct(payload)).toEqual({ name: undefined, carbs: undefined, protein: undefined, fat: undefined });
  });

  it('accepts string numbers', () => {
    const payload = { status: 1, product: { product_name: 'Milk', nutriments: { carbohydrates_100g: '4.8', proteins_100g: '3,4', fat_100g: '' } } };
    expect(parseProduct(payload)).toEqual({ name: 'Milk', carbs: 4.8, protein: undefined, fat: undefined });
  });
});

describe('lookupProduct', () => {
  afterEach(() => jest.restoreAllMocks());

  it('sends the generic user agent and parses the body', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ status: 1, product: { product_name: 'Rice', nutriments: { carbohydrates_100g: 78 } } }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    expect(await lookupProduct('123')).toEqual({ name: 'Rice', carbs: 78, protein: undefined, fat: undefined });
    expect(fetchMock.mock.calls[0][1].headers['User-Agent']).toBe('Fitmatter/0.1 (personal food log)');
  });

  it('returns null when the product is unknown', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ status: 0 }) }) as unknown as typeof fetch;
    expect(await lookupProduct('123')).toBeNull();
  });

  it('returns unavailable on network error', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new Error('offline')) as unknown as typeof fetch;
    expect(await lookupProduct('123')).toBe('unavailable');
  });

  it('returns unavailable on server error', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({ ok: false, status: 503 }) as unknown as typeof fetch;
    expect(await lookupProduct('123')).toBe('unavailable');
  });

  it('returns unavailable on timeout', async () => {
    jest.useFakeTimers();
    globalThis.fetch = jest.fn(
      (_url: string, init: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted')))),
    ) as unknown as typeof fetch;
    const result = lookupProduct('123');
    await jest.advanceTimersByTimeAsync(8000);
    expect(await result).toBe('unavailable');
    jest.useRealTimers();
  });
});
