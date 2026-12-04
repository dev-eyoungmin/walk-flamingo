import { MODE_FALLING, MODE_PLAYING, PHYSICS } from './constants';
import type { SimState } from './state';

/** Fall replay: frames recorded per second, seconds kept, playback speed (slow motion). */
export const REPLAY = { FPS: 30, SECONDS: 3.5, SPEED: 0.35 } as const;
/** Share of the fall to hold on: early enough that the tumbling flamingo hasn't dropped out of frame yet */
export const FREEZE_FALL_SHARE = 0.15;

/** Frames kept in the ring buffer. */
const MAX_FRAMES = Math.ceil(REPLAY.FPS * REPLAY.SECONDS);

/** Ring buffer of state snapshots. `head` is the next slot to write; `nextAt` the sim time of the next frame. */
export type ReplayBuffer = { frames: SimState[]; head: number; len: number; nextAt: number };

export function createReplayBuffer(): ReplayBuffer {
  'worklet';
  return { frames: [], head: 0, len: 0, nextAt: 0 };
}

/**
 * Exact deep copy of every field (SimState is flat: numbers and number arrays). `withTrace` false
 * leaves the trace out entirely (it grows all run long, so copying it every recorded frame adds up).
 */
function cloneSim(s: SimState, withTrace: boolean): SimState {
  'worklet';
  const src = s as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  const keys = Object.keys(src);
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    if (!withTrace && key === 'trace') {
      out[key] = [];
      continue;
    }
    const v = src[key];
    out[key] = Array.isArray(v) ? v.slice() : v;
  }
  return out as unknown as SimState;
}

/**
 * Copy of a state for display only: the trace is dropped, the effects outbox is empty and the
 * game over counts as sent, so a frame can never trigger sounds, haptics or a second game over.
 */
export function snapshotSim(s: SimState): SimState {
  'worklet';
  const out = cloneSim(s, false);
  out.fxLen = 0;
  out.gameOverSent = 1;
  return out;
}

/** Records a frame at most every 1/FPS seconds of sim time, while playing or falling. */
export function recordFrame(buf: ReplayBuffer, s: SimState): void {
  'worklet';
  if (s.mode !== MODE_PLAYING && s.mode !== MODE_FALLING) return;
  // Sim time moves in fixed steps; the tolerance keeps float drift from skipping a frame
  if (s.t < buf.nextAt - 1e-4) return;
  buf.nextAt = s.t + 1 / REPLAY.FPS;
  const frame = snapshotSim(s);
  if (buf.frames.length < MAX_FRAMES) buf.frames.push(frame);
  else buf.frames[buf.head] = frame;
  buf.head = (buf.head + 1) % MAX_FRAMES;
  buf.len = Math.min(buf.len + 1, MAX_FRAMES);
}

/** Recorded frames, oldest first. */
export function orderedFrames(buf: ReplayBuffer): SimState[] {
  'worklet';
  if (buf.len < MAX_FRAMES) return buf.frames.slice(0, buf.len);
  return buf.frames.slice(buf.head).concat(buf.frames.slice(0, buf.head));
}

/** The frame to hold on: the first one well into the fall, otherwise the last one. */
export function freezeIndex(frames: SimState[]): number {
  'worklet';
  const at = FREEZE_FALL_SHARE * PHYSICS.FALL_DURATION;
  for (let i = 0; i < frames.length; i++) {
    if (frames[i].mode === MODE_FALLING && frames[i].fallT >= at) return i;
  }
  return frames.length - 1;
}

/** Starts a playback: an exact copy of the live state to restore later, and the frames to show. */
export function beginPlayback(buf: ReplayBuffer, s: SimState): { saved: SimState; frames: SimState[] } {
  'worklet';
  return { saved: cloneSim(s, true), frames: orderedFrames(buf) };
}

/** Ends a playback: the state to put back (the post-game state, so Continue still works). */
export function endPlayback(saved: SimState): SimState {
  'worklet';
  return cloneSim(saved, true);
}
