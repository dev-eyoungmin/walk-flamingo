import { focusCropRect } from './cardCrop';

const ASPECT = 1200 / (630 - 176);

describe('focusCropRect', () => {
  it('centers on the focus horizontally and puts it at 60% of the height', () => {
    const r = focusCropRect(2622, 1206, 1300, 700, ASPECT, 0.55);
    expect(r.h).toBeCloseTo(1206 * 0.55);
    expect(r.w / r.h).toBeCloseTo(ASPECT);
    expect(r.x + r.w / 2).toBeCloseTo(1300);
    expect(r.y + r.h * 0.6).toBeCloseTo(700);
  });

  it('clamps at the left and bottom edges and keeps the focus inside', () => {
    const r = focusCropRect(2622, 1206, 50, 1180, ASPECT, 0.55);
    expect(r.x).toBe(0);
    expect(r.y + r.h).toBeCloseTo(1206);
    expect(r.w / r.h).toBeCloseTo(ASPECT);
    expect(50).toBeGreaterThanOrEqual(r.x);
    expect(50).toBeLessThanOrEqual(r.x + r.w);
    expect(1180).toBeGreaterThanOrEqual(r.y);
    expect(1180).toBeLessThanOrEqual(r.y + r.h);
  });

  it('clamps at the right and top edges', () => {
    const r = focusCropRect(2622, 1206, 2600, 5, ASPECT, 0.55);
    expect(r.x + r.w).toBeCloseTo(2622);
    expect(r.y).toBe(0);
  });

  it('shrinks the rect to fit a narrow image and stays inside', () => {
    const r = focusCropRect(400, 1200, 200, 600, ASPECT, 0.9);
    expect(r.w).toBeLessThanOrEqual(400);
    expect(r.h).toBeLessThanOrEqual(1200);
    expect(r.w / r.h).toBeCloseTo(ASPECT);
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.y).toBeGreaterThanOrEqual(0);
  });
});
