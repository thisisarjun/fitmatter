import { parseGrams, parseWeight } from './validate';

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

describe('parseWeight', () => {
  it.each([
    ['70', { kg: 70 }],
    [' 70,46 ', { kg: 70.5 }],
    ['20', { kg: 20 }],
    ['400', { kg: 400 }],
  ])('accepts %j as %j', (text, expected) => {
    expect(parseWeight(text)).toEqual(expected);
  });

  it.each([
    ['', 'Enter a weight in kg'],
    ['abc', 'Enter a weight in kg'],
    ['0', 'Enter a weight between 20 and 400 kg'],
    ['-70', 'Enter a weight between 20 and 400 kg'],
    ['19.9', 'Enter a weight between 20 and 400 kg'],
    ['400.1', 'Enter a weight between 20 and 400 kg'],
    ['7000', 'Enter a weight between 20 and 400 kg'],
  ])('rejects %j with %j', (text, error) => {
    expect(parseWeight(text)).toEqual({ error });
  });
});
