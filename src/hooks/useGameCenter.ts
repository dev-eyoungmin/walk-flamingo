import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { GameStats } from '../game/GameCanvas';
import { gcAuthenticate, gcAvailable, gcIsAuthenticated, gcSeedBestDistance, gcShow, gcSubmit, scoresForRun } from '../lib/gameCenter';
import { t } from '../i18n';

/**
 * Game Center sign-in and leaderboards (iOS). Signs in once at launch; the first time that succeeds on
 * this device, the best distance recorded before Game Center existed is posted once. A failed post is
 * retried after the next confirmed sign-in (a finished run or opening the leaderboards) or next launch.
 *
 * @param bestDistance the stored best distance, or null while it is still loading
 */
export function useGameCenter(bestDistance: number | null) {
  const available = gcAvailable();
  const [authed, setAuthed] = useState(false);
  // In flight or done this session; cleared again when the post failed so it can be retried
  const seeding = useRef(false);
  // Bumped after a confirmed sign-in to retry a seed that failed earlier
  const [seedRetry, setSeedRetry] = useState(0);

  useEffect(() => {
    if (!available) return;
    gcAuthenticate().then((ok) => {
      if (ok) setAuthed(true);
    });
  }, [available]);

  useEffect(() => {
    if (!authed || bestDistance === null || seeding.current) return;
    seeding.current = true;
    gcSeedBestDistance(bestDistance, AsyncStorage).then((done) => {
      if (!done) seeding.current = false;
    });
  }, [authed, bestDistance, seedRetry]);

  // A confirmed sign-in: mark it and retry a seed that has not gone through yet
  const signedIn = useCallback(() => {
    setAuthed(true);
    if (!seeding.current) setSeedRetry((n) => n + 1);
  }, []);

  const submitRun = useCallback(
    (stats: GameStats, daily: boolean) => {
      // GameKit can sign the player in after launch (e.g. from Settings), so ask it rather than our state
      if (!gcIsAuthenticated()) return;
      signedIn();
      for (const { id, value } of scoresForRun(stats, daily)) gcSubmit(id, value);
    },
    [signedIn],
  );

  const open = useCallback((id?: string) => {
    if (!gcAvailable()) return;
    (async () => {
      const ok = gcIsAuthenticated() || (await gcAuthenticate());
      if (!ok) {
        Alert.alert(t('gc.signInTitle'), t('gc.signInBody'));
        return;
      }
      signedIn();
      await gcShow(id);
    })();
  }, [signedIn]);

  return { available, authed, submitRun, open };
}
