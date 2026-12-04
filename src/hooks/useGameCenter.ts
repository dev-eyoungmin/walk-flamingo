import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { GameStats } from '../game/GameCanvas';
import { gcAuthenticate, gcAvailable, gcIsAuthenticated, gcShow, gcSubmit, LEADERBOARDS, scoresForRun } from '../lib/gameCenter';
import { t } from '../i18n';

/** Set once the stored best distance has been posted after the first sign-in on this device. */
const SEEDED_KEY = '@wobby_gc_seeded';

/**
 * Game Center sign-in and leaderboards (iOS). Signs in once at launch; the first time that succeeds on
 * this device, the best distance recorded before Game Center existed is posted once.
 *
 * @param bestDistance the stored best distance, or null while it is still loading
 */
export function useGameCenter(bestDistance: number | null) {
  const available = gcAvailable();
  const [authed, setAuthed] = useState(false);
  const seeding = useRef(false);

  useEffect(() => {
    if (!available) return;
    gcAuthenticate().then((ok) => {
      if (ok) setAuthed(true);
    });
  }, [available]);

  useEffect(() => {
    if (!authed || bestDistance === null || seeding.current) return;
    seeding.current = true;
    (async () => {
      try {
        if (await AsyncStorage.getItem(SEEDED_KEY)) return;
        if (bestDistance > 0) await gcSubmit(LEADERBOARDS.distance, bestDistance);
        await AsyncStorage.setItem(SEEDED_KEY, '1');
      } catch {
        // Try again next launch
      }
    })();
  }, [authed, bestDistance]);

  const submitRun = useCallback((stats: GameStats, daily: boolean) => {
    // GameKit can sign the player in after launch (e.g. from Settings), so ask it rather than our state
    if (!gcIsAuthenticated()) return;
    setAuthed(true);
    for (const { id, value } of scoresForRun(stats, daily)) gcSubmit(id, value);
  }, []);

  const open = useCallback((id?: string) => {
    if (!gcAvailable()) return;
    (async () => {
      const ok = gcIsAuthenticated() || (await gcAuthenticate());
      if (!ok) {
        Alert.alert(t('gc.signInTitle'), t('gc.signInBody'));
        return;
      }
      setAuthed(true);
      await gcShow(id);
    })();
  }, []);

  return { available, authed, submitRun, open };
}
