import { COIN, COIN_KIND_FLAKE, WINTER } from './constants';
import type { SimState } from './state';
import { SimConfig, terrainOffsetAt } from './terrain';
import { randCoin } from './util';

/** Winter Fest: a snowflake token every ~30 m, placed like gold coins (not magnetized). */
export function spawnFlake(s: SimState, cfg: SimConfig, canSpawn: boolean): void {
  'worklet';
  if (s.winter !== 1 || !canSpawn || s.meters < s.nextFlakeAt) return;
  const slots = s.coinSlots;
  for (let c = 0; c < COIN.MAX; c++) {
    const b = c * COIN.SLOT;
    if (slots[b] > 0.5 || slots[b + 4] > 0) continue;
    const wx = s.scrollX + cfg.width + 30;
    slots[b] = 1;
    slots[b + 1] = wx;
    slots[b + 2] = cfg.groundY + terrainOffsetAt(cfg, wx) - WINTER.HEIGHT_U * cfg.unit;
    slots[b + 3] = WINTER.POINTS;
    slots[b + 4] = 0;
    slots[b + 5] = COIN_KIND_FLAKE;
    slots[b + 6] = 0;
    s.nextFlakeAt = s.meters + WINTER.GAP_M + randCoin(s) * WINTER.GAP_RANGE_M;
    return;
  }
}
