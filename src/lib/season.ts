/** Winter Fest: a time-limited event with a snowflake track. Pure functions over ProgressData. */
// Type-only: progress.ts imports this module, so a runtime import back would be a require cycle
import type { ProgressData } from './progress';

export const WINTER_START = new Date(2026, 11, 1);
export const WINTER_END = new Date(2027, 0, 7, 23, 59, 59);

export function isWinterFest(now: Date): boolean {
  return now >= WINTER_START && now <= WINTER_END;
}

/** First and last UTC course day of the event (YYYY-MM-DD, compared as strings). */
const WINTER_FIRST_DAY = '2026-12-01';
const WINTER_LAST_DAY = '2027-01-07';

/**
 * Whether today's course (keyed by UTC day) is a Winter Fest course. Everyone plays the same course,
 * so this follows the course day rather than each player's local clock.
 */
export function isWinterFestCourseDay(day: string): boolean {
  return day >= WINTER_FIRST_DAY && day <= WINTER_LAST_DAY;
}

export const WINTER_TIERS = [
  { need: 20, reward: { kind: 'accessory', id: 'santa' } },
  { need: 60, reward: { kind: 'coins', amount: 300 } },
  { need: 120, reward: { kind: 'skin', id: 'frost' } },
] as const;

export function winterStatus(
  data: ProgressData,
  now: Date,
): { active: boolean; flakes: number; claimed: number; next: (typeof WINTER_TIERS)[number] | null; claimable: boolean } {
  const { flakes, claimed } = data.winter;
  const next = WINTER_TIERS[claimed] ?? null;
  return { active: isWinterFest(now), flakes, claimed, next, claimable: next !== null && flakes >= next.need };
}

/** Claim the next ready tier (one per call). Still allowed after the event ends. */
export function claimWinter(data: ProgressData, now: Date): { data: ProgressData; tier: number } | null {
  const status = winterStatus(data, now);
  if (!status.claimable || !status.next) return null;
  const { reward } = status.next;
  let next: ProgressData = { ...data, winter: { ...data.winter, claimed: status.claimed + 1 } };
  if (reward.kind === 'coins') {
    // Same as addCoins in progress.ts (not imported to avoid the require cycle)
    const n = Math.max(0, Math.floor(reward.amount));
    next = { ...next, wallet: next.wallet + n, lifetimeCoins: next.lifetimeCoins + n };
  }
  else if (reward.kind === 'accessory') {
    if (!next.ownedAccessories.includes(reward.id)) next = { ...next, ownedAccessories: [...next.ownedAccessories, reward.id] };
  } else if (!next.ownedSkins.includes(reward.id)) {
    next = { ...next, ownedSkins: [...next.ownedSkins, reward.id] };
  }
  return { data: next, tier: status.claimed + 1 };
}
