import { parseGrams } from './validate';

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
