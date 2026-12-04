import { claimWinter, isWinterFest, isWinterFestCourseDay } from './season';
import { readFileSync } from 'fs';
import { join } from 'path';
import { emptyProgress } from './progress';

const now = new Date(2026, 11, 10, 12);

describe('winter fest', () => {
  it('is active only inside the window', () => {
    expect(isWinterFest(new Date(2026, 11, 1))).toBe(true);
    expect(isWinterFest(new Date(2027, 0, 7, 23))).toBe(true);
    expect(isWinterFest(new Date(2026, 10, 30))).toBe(false);
    expect(isWinterFest(new Date(2027, 0, 8))).toBe(false);
  });

  it('follows the UTC course day for daily courses', () => {
    expect(isWinterFestCourseDay('2026-11-30')).toBe(false);
    expect(isWinterFestCourseDay('2026-12-01')).toBe(true);
    expect(isWinterFestCourseDay('2026-12-24')).toBe(true);
    expect(isWinterFestCourseDay('2027-01-07')).toBe(true);
    expect(isWinterFestCourseDay('2027-01-08')).toBe(false);
  });

  it('claims tiers in order, one per call', () => {
    let data = { ...emptyProgress(now), winter: { flakes: 120, claimed: 0 } };
    const a = claimWinter(data, now)!;
    expect(a.tier).toBe(1);
    expect(a.data.ownedAccessories).toContain('santa');
    const b = claimWinter(a.data, now)!;
    expect(b.tier).toBe(2);
    expect(b.data.wallet).toBe(a.data.wallet + 300);
    expect(b.data.lifetimeCoins).toBe(a.data.lifetimeCoins + 300);
    const c = claimWinter(b.data, now)!;
    expect(c.tier).toBe(3);
    expect(c.data.ownedSkins).toContain('frost');
    expect(claimWinter(c.data, now)).toBeNull();
    data = c.data;
    expect(data.winter.claimed).toBe(3);
  });

  it('returns null when nothing is ready, and allows claiming after the window', () => {
    expect(claimWinter({ ...emptyProgress(now), winter: { flakes: 19, claimed: 0 } }, now)).toBeNull();
    const late = new Date(2027, 1, 1);
    expect(claimWinter({ ...emptyProgress(now), winter: { flakes: 20, claimed: 0 } }, late)?.tier).toBe(1);
  });
});

describe('season module', () => {
  it('imports only types from progress.ts (no require cycle)', () => {
    const src = readFileSync(join(__dirname, 'season.ts'), 'utf8');
    const fromProgress = src.split('\n').filter((l) => /from '\.\/progress'/.test(l));
    expect(fromProgress.every((l) => /^import type /.test(l))).toBe(true);
  });
});
