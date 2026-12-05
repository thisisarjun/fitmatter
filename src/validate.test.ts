import { parseAddForm } from './validate';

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

  it('allows zero macros', () => {
    expect(parseAddForm({ ...valid, carbs: '0' })).not.toHaveProperty('error');
  });
});
