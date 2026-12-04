/** Winter Fest: a time-limited event with a snowflake track. Pure functions over ProgressData. */
import { addCoins } from './progress';
import type { ProgressData } from './progress';

export const WINTER_START = new Date(2026, 11, 1);
export const WINTER_END = new Date(2027, 0, 7, 23, 59, 59);

export function isWinterFest(now: Date): boolean {
  return now >= WINTER_START && now <= WINTER_END;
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
  if (reward.kind === 'coins') next = addCoins(next, reward.amount);
  else if (reward.kind === 'accessory') {
    if (!next.ownedAccessories.includes(reward.id)) next = { ...next, ownedAccessories: [...next.ownedAccessories, reward.id] };
  } else if (!next.ownedSkins.includes(reward.id)) {
    next = { ...next, ownedSkins: [...next.ownedSkins, reward.id] };
  }
  return { data: next, tier: status.claimed + 1 };
}
