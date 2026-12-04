import { MODE_ATTRACT, MODE_FALLING, MODE_OVER, MODE_PLAYING, PHYSICS } from './constants';
import {
  beginPlayback,
  createReplayBuffer,
  endPlayback,
  FREEZE_FALL_SHARE,
  freezeIndex,
  orderedFrames,
  recordFrame,
  REPLAY,
  snapshotSim,
} from './replay';
import { createSimState, SimState } from './state';
import { advanceSim } from './step';
import { makeSimConfig, SimConfig, TERRAIN_FLAT } from './terrain';

const cfg: SimConfig = makeSimConfig(844, 330, [TERRAIN_FLAT, 20, 0]);
const DT = 1 / 60;

function balanceInput(s: SimState): number {
  const predicted = s.angle + s.omega * 0.25;
  return predicted > 0.02 ? 1 : predicted < -0.02 ? 2 : 0;
}

/** Plays `seconds` while balancing, then leans right until the run is over, recording every frame. */
function playAndFall(seconds: number) {
  const s = createSimState(cfg, MODE_PLAYING, 7);
  const buf = createReplayBuffer();
  for (let t = 0; t < seconds && s.mode === MODE_PLAYING; t += DT) {
    s.input = balanceInput(s);
    advanceSim(s, cfg, DT);
    recordFrame(buf, s);
  }
  for (let i = 0; i < 60 * 30 && s.mode !== MODE_OVER; i++) {
    s.input = 2;
    advanceSim(s, cfg, DT);
    recordFrame(buf, s);
  }
  return { s, buf };
}

describe('fall replay', () => {
  it('keeps at most 105 frames, oldest first', () => {
    const max = Math.ceil(REPLAY.FPS * REPLAY.SECONDS);
    expect(max).toBe(105);
    const s = createSimState(cfg, MODE_PLAYING, 3);
    const buf = createReplayBuffer();
    for (let t = 0; t < 10; t += DT) {
      s.input = balanceInput(s);
      advanceSim(s, cfg, DT);
      recordFrame(buf, s);
    }
    expect(s.mode).toBe(MODE_PLAYING);
    expect(buf.len).toBe(105);
    expect(buf.frames.length).toBe(105);
    const frames = orderedFrames(buf);
    expect(frames.length).toBe(105);
    for (let i = 1; i < frames.length; i++) expect(frames[i].t).toBeGreaterThan(frames[i - 1].t);
    // The newest frame is the latest state, and the window covers about REPLAY.SECONDS
    expect(frames[104].t).toBeCloseTo(s.t, 1);
    expect(frames[104].t - frames[0].t).toBeGreaterThan(REPLAY.SECONDS - 0.2);
    expect(frames[104].t - frames[0].t).toBeLessThan(REPLAY.SECONDS + 0.1);
  });

  it('records only while playing or falling, at the replay frame rate', () => {
    const attract = createSimState(cfg, MODE_ATTRACT, 1);
    const buf = createReplayBuffer();
    for (let i = 0; i < 120; i++) {
      advanceSim(attract, cfg, DT);
      recordFrame(buf, attract);
    }
    expect(buf.len).toBe(0);

    const { s, buf: fallBuf } = playAndFall(2);
    expect(s.mode).toBe(MODE_OVER);
    const frames = orderedFrames(fallBuf);
    const len = fallBuf.len;
    for (let i = 0; i < 60; i++) {
      advanceSim(s, cfg, DT);
      recordFrame(fallBuf, s);
    }
    expect(fallBuf.len).toBe(len);
    expect(frames.every((f) => f.mode === MODE_PLAYING || f.mode === MODE_FALLING)).toBe(true);
    for (let i = 1; i < frames.length; i++) expect(frames[i].t - frames[i - 1].t).toBeGreaterThanOrEqual(1 / REPLAY.FPS - 1e-3);
  });

  it('snapshot is a deep copy', () => {
    const { s } = playAndFall(1);
    s.coinSlots[0] = 0.25;
    s.fxLen = 3;
    const frame = snapshotSim(s);
    s.coinSlots[0] = 0.75;
    s.items[0] = 42;
    s.obs[0] = 9;
    s.chickJoin[0] = 5;
    expect(frame.coinSlots[0]).toBe(0.25);
    expect(frame.items[0]).not.toBe(42);
    expect(frame.obs[0]).not.toBe(9);
    expect(frame.chickJoin[0]).not.toBe(5);
    expect(frame.coinSlots).not.toBe(s.coinSlots);
    // Every field is carried over (including ones added after replay.ts was written)
    expect(Object.keys(frame).sort()).toEqual(Object.keys(s).sort());
    expect(frame.lap).toBe(s.lap);
    expect(frame.flakes).toBe(s.flakes);
    // A frame never sends trace data, sounds or a second game over
    expect(frame.trace).toEqual([]);
    expect(frame.fx.length).toBe(s.fx.length);
    expect(frame.fx).not.toBe(s.fx);
    expect(frame.fxLen).toBe(0);
    expect(frame.gameOverSent).toBe(1);
  });

  it('snapshot never copies the trace', () => {
    const s = createSimState(cfg, MODE_PLAYING, 4);
    s.trace = Array.from({ length: 2000 }, (_, i) => i);
    const source = s.trace;
    // Recording runs every frame on the UI thread: the trace must not even be sliced
    const slice = jest.spyOn(source, 'slice');
    const frame = snapshotSim(s);
    expect(slice).not.toHaveBeenCalled();
    slice.mockRestore();
    expect(frame.trace.length).toBe(0);
    expect(frame.trace).not.toBe(source);
    expect(s.trace).toBe(source);
    expect(s.trace.length).toBe(2000);
    expect(s.trace[1999]).toBe(1999);
  });

  it('freezeIndex picks the mid-fall frame', () => {
    const mid = FREEZE_FALL_SHARE * PHYSICS.FALL_DURATION;
    const frame = (mode: number, fallT: number): SimState => ({ ...createSimState(cfg, mode, 1), fallT });
    const frames = [
      frame(MODE_PLAYING, 0),
      frame(MODE_PLAYING, 0),
      frame(MODE_FALLING, 0.05),
      frame(MODE_FALLING, mid - 0.01),
      frame(MODE_FALLING, mid + 0.01),
      frame(MODE_FALLING, 0.6),
    ];
    expect(freezeIndex(frames)).toBe(4);
    expect(freezeIndex(frames.slice(0, 4))).toBe(3);

    const { buf } = playAndFall(2);
    const real = orderedFrames(buf);
    const i = freezeIndex(real);
    expect(real[i].mode).toBe(MODE_FALLING);
    expect(real[i].fallT).toBeGreaterThanOrEqual(mid);
    expect(real[i - 1].mode === MODE_PLAYING || real[i - 1].fallT < mid).toBe(true);
  });

  it('restores the final state after playback', () => {
    const { s, buf } = playAndFall(2);
    s.gameOverSent = 1;
    s.fxLen = 2;
    const original = JSON.parse(JSON.stringify(s));
    const { saved, frames } = beginPlayback(buf, s);
    expect(frames.length).toBe(buf.len);
    // Playback replaces the live state with frame copies and may scribble on it
    let live: SimState = s;
    for (const f of frames) {
      live = snapshotSim(f);
      live.t += 1;
      live.coinSlots[0] = 123;
    }
    s.coinSlots[0] = 456;
    s.trace.push(99);
    s.mode = MODE_PLAYING;
    const restored = endPlayback(saved);
    expect(restored).toEqual(original);
    expect(restored.gameOverSent).toBe(1);
    expect(restored.trace).toEqual(original.trace);
    expect(live).not.toBe(restored);
  });
});
