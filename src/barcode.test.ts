import { normalizeBarcode } from './barcode';

describe('normalizeBarcode', () => {
  it.each([
    ['0012345678905', '012345678905'],
    ['4006381333931', '4006381333931'],
    ['012345678905', '012345678905'],
    ['96385074', '96385074'],
    ['  4006381333931 \n', '4006381333931'],
  ])('%j -> %j', (raw, expected) => {
    expect(normalizeBarcode(raw)).toBe(expected);
  });
});
