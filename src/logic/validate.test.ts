import { parseGoal, parseGrams } from './validate';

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
