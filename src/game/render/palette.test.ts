import { computePalette } from './palette';

describe('computePalette wild grade', () => {
  it('wild tint shifts colors', () => {
    expect(computePalette(0, 0, 0, 1).grass).not.toBe(computePalette(0, 0, 0, 0).grass);
  });

  it('wild=0 is unchanged', () => {
    expect(computePalette(0, 0, 0, 0)).toEqual(computePalette(0, 0, 0));
  });
});
