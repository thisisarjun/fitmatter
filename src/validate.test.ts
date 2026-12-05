import { parseAddForm, parseGrams } from './validate';

describe('parseGrams', () => {
  it.each([
    ['40', 40],
    [' 2,5 ', 2.5],
    ['0', null],
    ['', null],
    ['-3', null],
    ['abc', null],
  ])('parses %j as %j', (text, expected) => {
    expect(parseGrams(text)).toBe(expected);
  });
});

const valid = { barcode: '123', name: 'Oats', carbs: '60', protein: '10', fat: '7', grams: '40' };

describe('parseAddForm', () => {
  it('parses a valid form', () => {
    expect(parseAddForm(valid)).toEqual({
      barcode: '123',
      name: 'Oats',
      macros: { carbs: 60, protein: 10, fat: 7 },
      grams: 40,
    });
  });

  it.each([
    ['barcode', { barcode: ' ' }],
    ['name', { name: '' }],
    ['negative macro', { fat: '-1' }],
    ['non-numeric macro', { carbs: 'abc' }],
    ['empty macro', { protein: '' }],
    ['zero grams', { grams: '0' }],
  ])('rejects invalid %s', (_, override) => {
    expect(parseAddForm({ ...valid, ...override })).toHaveProperty('error');
  });

  it('accepts a comma decimal separator', () => {
    expect(parseAddForm({ ...valid, carbs: '1,5' })).toHaveProperty('macros.carbs', 1.5);
  });

  it('allows zero macros', () => {
    expect(parseAddForm({ ...valid, carbs: '0' })).not.toHaveProperty('error');
  });
});
