import { parseAddForm, parseFood, parseGoal, parseGrams } from './validate';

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
    ['single macro over 100', { carbs: '250', protein: '0', fat: '0' }],
    ['sum over 100.5', { carbs: '60', protein: '30', fat: '10.6' }],
  ])('rejects %s', (_, override) => {
    expect(parseAddForm({ ...valid, ...override })).toEqual({ error: "Macros per 100g can't add up to more than 100g" });
  });

  it.each([
    ['100.3 total', { carbs: '60', protein: '30', fat: '10.3' }],
    ['100 total', { carbs: '60', protein: '30', fat: '10' }],
  ])('accepts %s', (_, override) => {
    expect(parseAddForm({ ...valid, ...override })).not.toHaveProperty('error');
  });

  it.each([
    ['name', { name: '' }],
    ['negative macro', { fat: '-1' }],
    ['non-numeric macro', { carbs: 'abc' }],
    ['empty macro', { protein: '' }],
    ['zero grams', { grams: '0' }],
  ])('rejects invalid %s', (_, override) => {
    expect(parseAddForm({ ...valid, ...override })).toHaveProperty('error');
  });

  it('parses a blank barcode as none', () => {
    expect(parseAddForm({ ...valid, barcode: ' ' })).toMatchObject({ barcode: null });
  });

  it('accepts a comma decimal separator', () => {
    expect(parseAddForm({ ...valid, carbs: '1,5' })).toHaveProperty('macros.carbs', 1.5);
  });

  it('allows zero macros', () => {
    expect(parseAddForm({ ...valid, carbs: '0' })).not.toHaveProperty('error');
  });
});

describe('parseFood', () => {
  it('returns the trimmed name and Macros', () => {
    expect(parseFood({ ...valid, name: ' Oats ' })).toEqual({ name: 'Oats', macros: { carbs: 60, protein: 10, fat: 7 } });
  });

  it('requires a name', () => {
    expect(parseFood({ ...valid, name: ' ' })).toEqual({ error: 'Name is required' });
  });

  it('rejects Macros over 100g together', () => {
    expect(parseFood({ ...valid, carbs: '60', protein: '30', fat: '10.6' })).toEqual({
      error: "Macros per 100g can't add up to more than 100g",
    });
  });
});

describe('parseGoal', () => {
  it('parses grams with a comma or zero', () => {
    expect(parseGoal({ carbs: '200', protein: '62,5', fat: '0' })).toEqual({ carbs: 200, protein: 62.5, fat: 0 });
  });

  it.each([
    [{ carbs: '', protein: '10', fat: '10' }, 'Goal must be numbers of 0 or more'],
    [{ carbs: '10', protein: '-1', fat: '10' }, 'Goal must be numbers of 0 or more'],
    [{ carbs: '0', protein: '0', fat: '0' }, 'Set at least one above 0'],
  ])('rejects %j', (form, error) => {
    expect(parseGoal(form)).toEqual({ error });
  });
});
