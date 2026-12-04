import { useCallback, useRef } from 'react';
import * as Haptics from 'expo-haptics';
import { coinSfx, SfxName } from '../lib/sfx';
import {
  FX_PERFECT,
  FX_RESCUE,
  FX_STAGE_CLEAR,
  FX_BIOME,
  FX_CHICK_JOIN,
  FX_CHICK_LOST,
  FX_FEVER_END,
  FX_FEVER_START,
  FX_FLAP,
  FX_ITEM,
  FX_BRANCH_DODGED,
  FX_BRANCH_HIT,
  FX_CHALLENGE_FAIL,
  FX_CHALLENGE_START,
  FX_CHALLENGE_SUCCESS,
  FX_COIN,
  FX_COMBO_UP,
  FX_FALL,
  FX_GUST,
  FX_ICE,
  FX_MILESTONE,
  FX_NEAR_MISS,
  FX_QUAKE,
  FX_RANK_UP,
  FX_ROCK_BRACED,
  FX_ROCK_TRIP,
  FX_SHIELD_SAVE,
  FX_SPEED_CHANGE,
  FX_WARNING,
  FX_BEST_PASSED,
  FX_COIN_RAIN,
  FX_GULL_LAND,
  FX_GULL_SHOO,
  FX_TUTORIAL_STEP,
  FX_LAP,
  FX_FLAKE,
} from '../game/sim/fx';

const impact = (style: Haptics.ImpactFeedbackStyle) => Haptics.impactAsync(style).catch(() => undefined);
const notify = (type: Haptics.NotificationFeedbackType) => Haptics.notificationAsync(type).catch(() => undefined);

/** Maps simulation effect codes to sounds and haptics. */
export function useGameFeedback(playSfx: (name: SfxName) => void, setMusicRate?: (rate: number) => void) {
  const lastCoinHaptic = useRef(0);

  return useCallback(
    (code: number, value = 0) => {
      switch (code) {
        case FX_PERFECT:
        case FX_RESCUE:
        case FX_STAGE_CLEAR:
          playSfx('challengeSuccess');
          notify(Haptics.NotificationFeedbackType.Success);
          break;
        case FX_FEVER_START:
          playSfx('comboUp');
          notify(Haptics.NotificationFeedbackType.Success);
          setMusicRate?.(1.18);
          break;
        case FX_FEVER_END:
          setMusicRate?.(1);
          break;
        case FX_ITEM:
          playSfx('challengeSuccess');
          impact(Haptics.ImpactFeedbackStyle.Medium);
          break;
        case FX_FLAP:
          playSfx('obstacleSwipe');
          impact(Haptics.ImpactFeedbackStyle.Medium);
          break;
        case FX_CHICK_JOIN:
          playSfx('nearMiss');
          notify(Haptics.NotificationFeedbackType.Success);
          break;
        case FX_CHICK_LOST:
          playSfx('challengeFail');
          break;
        case FX_BIOME:
        case FX_LAP:
          playSfx('challengeStart');
          impact(Haptics.ImpactFeedbackStyle.Medium);
          break;
        case FX_FLAKE:
          // playSfx has no rate control, so the snowflake reuses the plain coin sound
          playSfx('coinCollect');
          impact(Haptics.ImpactFeedbackStyle.Light);
          break;
        case FX_COIN: {
          // value = position in the pickup chain; every 5th pays bonus coins
          playSfx(coinSfx(value));
          if (value > 0 && value % 5 === 0) {
            notify(Haptics.NotificationFeedbackType.Success);
            break;
          }
          const now = Date.now();
          if (now - lastCoinHaptic.current > 90) {
            lastCoinHaptic.current = now;
            impact(Haptics.ImpactFeedbackStyle.Light);
          }
          break;
        }
        case FX_COMBO_UP:
          playSfx('comboUp');
          impact(Haptics.ImpactFeedbackStyle.Medium);
          break;
        case FX_NEAR_MISS:
          // value 1 = CLUTCH, a save from the very edge
          if (value === 1) {
            playSfx('clutch');
            impact(Haptics.ImpactFeedbackStyle.Heavy);
          } else {
            playSfx('nearMiss');
          }
          notify(Haptics.NotificationFeedbackType.Success);
          break;
        case FX_MILESTONE:
          playSfx('challengeSuccess');
          impact(Haptics.ImpactFeedbackStyle.Heavy);
          break;
        case FX_RANK_UP:
          playSfx('comboUp');
          notify(Haptics.NotificationFeedbackType.Success);
          break;
        case FX_WARNING:
          playSfx('warningBeep');
          break;
        case FX_ROCK_TRIP:
        case FX_BRANCH_HIT:
          playSfx('obstacleHit');
          impact(Haptics.ImpactFeedbackStyle.Heavy);
          break;
        case FX_ROCK_BRACED:
        case FX_BRANCH_DODGED:
          playSfx('obstacleSwipe');
          impact(Haptics.ImpactFeedbackStyle.Light);
          break;
        case FX_GUST:
          playSfx('gust');
          impact(Haptics.ImpactFeedbackStyle.Medium);
          break;
        case FX_QUAKE:
          playSfx('quake');
          impact(Haptics.ImpactFeedbackStyle.Heavy);
          break;
        case FX_ICE:
        case FX_SPEED_CHANGE:
          playSfx('speedChange');
          break;
        case FX_CHALLENGE_START:
          playSfx('challengeStart');
          notify(Haptics.NotificationFeedbackType.Warning);
          break;
        case FX_CHALLENGE_SUCCESS:
          playSfx('challengeSuccess');
          notify(Haptics.NotificationFeedbackType.Success);
          break;
        case FX_CHALLENGE_FAIL:
          playSfx('challengeFail');
          break;
        case FX_SHIELD_SAVE:
          playSfx('nearMiss');
          notify(Haptics.NotificationFeedbackType.Success);
          break;
        case FX_BEST_PASSED:
          playSfx('comboUp');
          notify(Haptics.NotificationFeedbackType.Success);
          break;
        case FX_TUTORIAL_STEP:
          playSfx('challengeSuccess');
          impact(Haptics.ImpactFeedbackStyle.Light);
          break;
        case FX_GULL_LAND:
          playSfx('obstacleHit');
          impact(Haptics.ImpactFeedbackStyle.Medium);
          break;
        case FX_GULL_SHOO:
          playSfx('obstacleSwipe');
          notify(Haptics.NotificationFeedbackType.Success);
          break;
        case FX_COIN_RAIN:
          playSfx('challengeStart');
          impact(Haptics.ImpactFeedbackStyle.Medium);
          break;
        case FX_FALL:
          playSfx('gameOver');
          notify(Haptics.NotificationFeedbackType.Error);
          setMusicRate?.(1);
          break;
      }
    },
    [playSfx, setMusicRate],
  );
}
