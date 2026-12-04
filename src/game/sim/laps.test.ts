import {
  EVT_OBSTACLE,
  LAP,
  MODE_PLAYING,
  OBS_ROCK,
  POPUP_LAP,
  SIM_STEP,
  STAGE_ACTIVE,
  STAGE_IDLE,
  STAGE_WARNING,
} from './constants';
import { FX_BIOME, FX_LAP } from './fx';
import { scoreMult } from './helpers';
import { createSimState, SimState } from './state';
import { advanceSim, stepSim } from './step';
import { makeSimConfig, SimConfig, TERRAIN_FLAT } from './terrain';

const cfg: SimConfig = makeSimConfig(844, 330, [TERRAIN_FLAT, 20, 0]);
const DT = 1 / 60;

function drainCodes(s: SimState, into: number[]): void {
  for (let i = 0; i < s.fxLen; i++) into.push(s.fx[i * 2]);
  s.fxLen = 0;
}

function balanceInput(s: SimState): number {
  const predicted = s.angle + s.omega * 0.25;
  return predicted > 0.02 ? 1 : predicted < -0.02 ? 2 : 0;
}

/** One fixed simulation step with the balancing autopilot. */
function step(s: SimState): void {
  s.input = balanceInput(s);
  stepSim(s, cfg, SIM_STEP);
}

describe('laps', () => {
  it('enters lap 2 at 440 m', () => {
    const s = createSimState(cfg, MODE_PLAYING, 11);
    s.meters = 438;
    // Milestones and ranks below 440 m are already behind us
    s.lastMilestone = 300;
    s.rankIdx = 4;
    s.biome = 3;
    const fx: number[] = [];
    let guard = 0;
    while (s.meters < LAP.LENGTH_M && guard++ < 120 * 10) {
      expect(s.lap).toBe(0);
      step(s);
      drainCodes(s, fx);
    }
    expect(s.meters).toBeGreaterThanOrEqual(LAP.LENGTH_M);
    expect(s.lap).toBe(1);
    expect(s.popKind).toBe(POPUP_LAP);
    expect(s.popValue).toBe(2);
    expect(fx).toContain(FX_LAP);
  });

  it('crossing 440 m sounds the lap only, not the zone change as well', () => {
    const s = createSimState(cfg, MODE_PLAYING, 11);
    s.meters = 438;
    s.lastMilestone = 300;
    s.rankIdx = 4;
    s.biome = 3;
    let guard = 0;
    let codes: number[] = [];
    while (s.lap === 0 && guard++ < 120 * 10) {
      codes = [];
      step(s);
      drainCodes(s, codes);
    }
    // The step that raised the lap also wrapped the zone back to the meadow
    expect(s.lap).toBe(1);
    expect(s.biome).toBe(0);
    expect(codes).toContain(FX_LAP);
    expect(codes).not.toContain(FX_BIOME);
    expect(s.popKind).toBe(POPUP_LAP);
  });

  it('a zone change inside a lap still sounds', () => {
    const s = createSimState(cfg, MODE_PLAYING, 11);
    s.meters = 108;
    s.lastMilestone = 100;
    let guard = 0;
    const codes: number[] = [];
    while (s.biome === 0 && guard++ < 120 * 10) {
      step(s);
      drainCodes(s, codes);
    }
    expect(s.biome).toBe(1);
    expect(s.lap).toBe(0);
    expect(codes).toContain(FX_BIOME);
    expect(codes).not.toContain(FX_LAP);
  });

  it('lap bonus scales score multiplier', () => {
    const s = createSimState(cfg, MODE_PLAYING, 1);
    s.combo = 1;
    s.feverT = 0;
    s.chicks = 0;
    s.lap = 0;
    expect(scoreMult(s)).toBeCloseTo(1.0, 10);
    s.lap = 1;
    expect(scoreMult(s)).toBeCloseTo(1.1, 10);
    s.lap = 5;
    expect(scoreMult(s)).toBeCloseTo(1.3, 10);
  });

  it('lap-2 events are deterministic for a fixed seed', () => {
    const run = (): { s: SimState; doubles: number } => {
      // This seed rolls double rocks in the stretch
      const s = createSimState(cfg, MODE_PLAYING, 12);
      s.meters = 430;
      let doubles = 0;
      // Identical script for both runs: a fixed flap pattern layered over the autopilot
      for (let frame = 0; s.meters < 600 && frame < 60 * 200; frame++) {
        const nudge = frame % 97 < 3 ? 4 : 0;
        s.input = balanceInput(s) | nudge;
        const second = s.evSecond;
        advanceSim(s, cfg, DT);
        if (s.evSecond && !second) doubles++;
        if (s.mode !== MODE_PLAYING) break;
      }
      return { s, doubles };
    };
    const { s: a, doubles: da } = run();
    const { s: b, doubles: db } = run();
    expect(a.meters).toBeGreaterThanOrEqual(600);
    expect(a.lap).toBe(1);
    expect(da).toBeGreaterThanOrEqual(1);
    expect(da).toBe(db);
    expect(a.evCount).toBe(b.evCount);
    expect(a.score).toBe(b.score);
    expect(a.obs).toEqual(b.obs);
    expect(a.meters).toBe(b.meters);
  });

  it('double rock sends a second rock from the other side', () => {
    const s = createSimState(cfg, MODE_PLAYING, 5);
    s.lap = 1;
    // The scripted opening event is a rock
    let guard = 0;
    while (s.evStage !== STAGE_WARNING && guard++ < 120 * 10) step(s);
    expect(s.evType).toBe(EVT_OBSTACLE);
    expect(s.evSub).toBe(OBS_ROCK);
    s.evDouble = 1;
    s.evSecond = 0;

    guard = 0;
    while (s.obs[0] < 0.5 && guard++ < 120 * 5) step(s);
    expect(s.evStage).toBe(STAGE_ACTIVE);
    const firstDir = s.obs[8];

    guard = 0;
    while (s.obs[0] > 0.5 && guard++ < 120 * 5) step(s);
    expect(s.obs[0]).toBe(0);

    step(s);
    expect(s.evStage).toBe(STAGE_ACTIVE);
    expect(s.evType).toBe(EVT_OBSTACLE);
    expect(s.evSecond).toBe(1);
    expect(s.obs[0]).toBe(1);
    expect(s.obs[1]).toBe(OBS_ROCK);
    expect(s.obs[8]).toBe(-firstDir);

    // The second rock ends the event
    guard = 0;
    while (s.obs[0] > 0.5 && guard++ < 120 * 5) step(s);
    step(s);
    expect(s.evStage).toBe(STAGE_IDLE);
  });
});
