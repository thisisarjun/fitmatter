import { findFood } from './findFood';

jest.mock('./db', () => ({ getFoodByBarcode: jest.fn() }));
jest.mock('./openFoodFacts', () => ({ lookupProduct: jest.fn() }));

const getFoodByBarcode = require('./db').getFoodByBarcode as jest.Mock;
const lookupProduct = require('./openFoodFacts').lookupProduct as jest.Mock;
const own = { name: 'Oats', barcode: '123', macros: { carbs: 24, protein: 5.2, fat: 2.8 }, calories: null, grams: 40 };

beforeEach(() => {
  getFoodByBarcode.mockReset().mockResolvedValue(null);
  lookupProduct.mockReset();
});

test('prefers the latest own Entry without a lookup', async () => {
  getFoodByBarcode.mockResolvedValue(own);

  expect(await findFood('123')).toEqual({ ...own, source: 'entry' });
  expect(lookupProduct).not.toHaveBeenCalled();
});

test('fills from Open Food Facts at 100g with the barcode', async () => {
  lookupProduct.mockResolvedValue({ name: 'Oats', carbs: 60, protein: 13, fat: 7 });

  expect(await findFood('123')).toEqual({
    name: 'Oats',
    barcode: '123',
    macros: { carbs: 60, protein: 13, fat: 7 },
    grams: 100,
    source: 'lookup',
  });
});

test('is not-found when Open Food Facts has no product', async () => {
  lookupProduct.mockResolvedValue(null);

  expect(await findFood('123')).toBe('not-found');
});

test('is not-found when the product has no name and no Macros', async () => {
  lookupProduct.mockResolvedValue({});

  expect(await findFood('123')).toBe('not-found');
});

test('passes unavailable through', async () => {
  lookupProduct.mockResolvedValue('unavailable');

  expect(await findFood('123')).toBe('unavailable');
});

test('falls back to the lookup when storage fails', async () => {
  getFoodByBarcode.mockRejectedValue(new Error('disk busy'));
  lookupProduct.mockResolvedValue({ name: 'Oats', carbs: 60, protein: 13, fat: 7 });

  expect(await findFood('123')).toMatchObject({ name: 'Oats', source: 'lookup' });
});
