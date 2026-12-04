import { COIN, COIN_KIND_FLAKE, MODE_ATTRACT, MODE_PLAYING, SIM_STEP, WINTER } from './constants';
import { pullCoins } from './features';
import { FX_FLAKE } from './fx';
import { partWorld, scoreMult } from './helpers';
import { createSimState, SimState } from './state';
import { advanceSim, stepSim } from './step';
import { makeSimConfig, SimConfig, TERRAIN_FLAT } from './terrain';

const cfg: SimConfig = makeSimConfig(844, 330, [TERRAIN_FLAT, 20, 0]);
const DT = 1 / 60;

function balanceInput(s: SimState): number {
  const predicted = s.angle + s.omega * 0.25;
  return predicted > 0.02 ? 1 : predicted < -0.02 ? 2 : 0;
}

function flakeSlot(s: SimState): number {
  for (let c = 0; c < COIN.MAX; c++) {
    const b = c * COIN.SLOT;
    if (s.coinSlots[b] > 0.5 && s.coinSlots[b + 5] === COIN_KIND_FLAKE) return b;
  }
  return -1;
}

describe('winter snowflake tokens', () => {
  it('no flakes without winter', () => {
    const s = createSimState(cfg, MODE_PLAYING, 3, { winter: false });
    expect(s.winter).toBe(0);
    for (let t = 0; t < 60; t += DT) {
      s.input = balanceInput(s);
      advanceSim(s, cfg, DT);
      expect(flakeSlot(s)).toBe(-1);
      if (s.mode !== MODE_PLAYING) break;
    }
    expect(s.meters).toBeGreaterThan(WINTER.FIRST_M + WINTER.GAP_M);
    expect(s.flakes).toBe(0);
  });

  it('the title screen shows the snowfall but never spawns flakes', () => {
    const s = createSimState(cfg, MODE_ATTRACT, 3, { winter: true });
    expect(s.winter).toBe(1);
    for (let t = 0; t < 60; t += DT) {
      advanceSim(s, cfg, DT);
      expect(flakeSlot(s)).toBe(-1);
    }
    expect(s.mode).toBe(MODE_ATTRACT);
    expect(s.flakes).toBe(0);
  });

  it('flakes spawn and count', () => {
    const s = createSimState(cfg, MODE_PLAYING, 3, { winter: true });
    expect(s.winter).toBe(1);
    let guard = 0;
    while (s.meters < WINTER.FIRST_M && guard++ < 120 * 30) {
      s.input = balanceInput(s);
      stepSim(s, cfg, SIM_STEP);
    }
    const b = flakeSlot(s);
    expect(b).toBeGreaterThanOrEqual(0);
    expect(s.coinSlots[b + 3]).toBe(WINTER.POINTS);

    // Put the flake on the flamingo's head so the next step collects it
    const p = [0, 0];
    partWorld(s, cfg, 0, Math.cos(s.angle), Math.sin(s.angle), p);
    s.coinSlots[b + 1] = p[0];
    s.coinSlots[b + 2] = p[1];
    s.fxLen = 0;
    const score = s.score;
    const coins = s.coins;
    const expected = Math.round(WINTER.POINTS * scoreMult(s));
    s.input = balanceInput(s);
    stepSim(s, cfg, SIM_STEP);

    expect(s.coinSlots[b]).toBe(0);
    expect(s.flakes).toBe(1);
    expect(s.coins).toBe(coins + 1);
    // Plus one step of walking points
    expect(s.score - score).toBeGreaterThanOrEqual(expected);
    expect(s.score - score).toBeLessThan(expected + 1);
    const codes: number[] = [];
    for (let i = 0; i < s.fxLen; i++) codes.push(s.fx[i * 2]);
    expect(codes).toContain(FX_FLAKE);
  });

  it('magnet ignores flakes', () => {
    const s = createSimState(cfg, MODE_PLAYING, 3, { winter: true });
    const U = cfg.unit;
    s.magnetT = 5;
    const x = s.scrollX + cfg.storkX + 12 * U;
    const y = s.feetY - 15 * U;
    // Slot 0: a snowflake, slot 1: a normal coin as a control
    s.coinSlots.splice(0, COIN.SLOT, 1, x, y, WINTER.POINTS, 0, COIN_KIND_FLAKE, 0);
    s.coinSlots.splice(COIN.SLOT, COIN.SLOT, 1, x, y, COIN.VALUE, 0, 0, 0);
    pullCoins(s, cfg, 0.1);
    expect(s.coinSlots[1]).toBe(x);
    expect(s.coinSlots[2]).toBe(y);
    expect(s.coinSlots[COIN.SLOT + 1]).not.toBe(x);
  });
});
