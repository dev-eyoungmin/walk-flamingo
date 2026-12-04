import { Platform } from 'react-native';
import GameCenter from '../../modules/game-center';
import type { GameStats } from '../game/GameCanvas';

/** Leaderboard ids as configured in App Store Connect. */
export const LEADERBOARDS = { daily: 'wobby.daily_course', distance: 'wobby.best_distance' } as const;

const native = Platform.OS === 'ios' ? GameCenter : null;

/** Game Center is only on iOS builds that link the local GameCenter module. */
export function gcAvailable(): boolean {
  return native !== null;
}

/** Whether the local player is signed in right now (false when unavailable). */
export function gcIsAuthenticated(): boolean {
  try {
    return native?.isAuthenticated() ?? false;
  } catch {
    return false;
  }
}

/** Signs in (GameKit shows its own sheet when needed); resolves whether the player is signed in. */
export async function gcAuthenticate(): Promise<boolean> {
  if (!native) return false;
  try {
    return (await native.authenticate()) === true;
  } catch {
    return false;
  }
}

/** Posts a score; resolves whether it went through (false when unavailable or on error, never throws). */
export async function gcSubmit(id: string, value: number): Promise<boolean> {
  if (!native) return false;
  try {
    await native.submitScore(id, value);
    return true;
  } catch {
    // A missed submission is never worth interrupting the game for
    return false;
  }
}

/** Set once the stored best distance has been posted after the first sign-in on this device. */
export const GC_SEEDED_KEY = '@wobby_gc_seeded';

interface SeedStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

/**
 * Posts the best distance recorded before Game Center existed, once per device. The seed is only
 * marked done after a successful submit (or when there is nothing to post). Resolves true when it is
 * done, now or earlier; false when it should be tried again later.
 */
export async function gcSeedBestDistance(best: number, storage: SeedStorage): Promise<boolean> {
  try {
    if (await storage.getItem(GC_SEEDED_KEY)) return true;
    if (best > 0 && !(await gcSubmit(LEADERBOARDS.distance, best))) return false;
    await storage.setItem(GC_SEEDED_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

/** Opens one leaderboard, or the list of leaderboards without an id. */
export async function gcShow(id?: string): Promise<void> {
  if (!native) return;
  try {
    await native.showLeaderboard(id ?? null);
  } catch {
    // Nothing to show
  }
}

/**
 * Scores a finished run posts. Adventure stages are not comparable runs, so they post nothing;
 * a run that never left the start has nothing worth ranking.
 */
export function scoresForRun(stats: GameStats, daily: boolean): { id: string; value: number }[] {
  const meters = Math.floor(stats.meters);
  if (stats.stage || meters <= 0) return [];
  const out: { id: string; value: number }[] = [{ id: LEADERBOARDS.distance, value: meters }];
  if (daily) out.push({ id: LEADERBOARDS.daily, value: Math.floor(stats.score) });
  return out;
}
