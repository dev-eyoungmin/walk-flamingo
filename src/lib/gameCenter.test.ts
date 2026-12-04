import type { GameStats } from '../game/GameCanvas';

// The native GameCenter module never exists under Jest; these stand in for the RN/Expo runtime
const mockPlatform = { OS: 'ios' };
const mockRequireOptional = jest.fn((_name: string): unknown => null);
jest.mock('react-native', () => ({ Platform: mockPlatform }));
jest.mock('expo-modules-core', () => ({ requireOptionalNativeModule: (name: string) => mockRequireOptional(name) }));

type GC = typeof import('./gameCenter');
const load = (): GC => {
  let mod!: GC;
  jest.isolateModules(() => {
    mod = require('./gameCenter');
  });
  return mod;
};

const stats = (overrides: Partial<GameStats> = {}): GameStats => ({
  score: 1234,
  meters: 87,
  coins: 0,
  bestCombo: 0,
  nearMisses: 0,
  dodges: 0,
  challenges: 0,
  fevers: 0,
  items: 0,
  flaps: 0,
  chicksMax: 0,
  time: 0,
  zones: 0,
  fallEvent: -1,
  fallWeather: 0,
  fallBiome: 0,
  fallAfterHit: false,
  ...overrides,
});

beforeEach(() => {
  mockPlatform.OS = 'ios';
  mockRequireOptional.mockReset();
  mockRequireOptional.mockReturnValue(null);
});

describe('scoresForRun', () => {
  const { scoresForRun, LEADERBOARDS } = load();

  it('uses the leaderboard ids from App Store Connect', () => {
    expect(LEADERBOARDS).toEqual({ daily: 'wobby.daily_course', distance: 'wobby.best_distance' });
  });

  it('submits the distance of a regular run', () => {
    expect(scoresForRun(stats(), false)).toEqual([{ id: 'wobby.best_distance', value: 87 }]);
  });

  it("also submits the score of today's course", () => {
    expect(scoresForRun(stats(), true)).toEqual([
      { id: 'wobby.best_distance', value: 87 },
      { id: 'wobby.daily_course', value: 1234 },
    ]);
  });

  it('submits nothing for an adventure stage', () => {
    expect(scoresForRun(stats({ stage: 2 }), false)).toEqual([]);
  });

  it('submits nothing for a zero-meter run', () => {
    expect(scoresForRun(stats({ meters: 0 }), false)).toEqual([]);
    expect(scoresForRun(stats({ meters: 0 }), true)).toEqual([]);
  });

  it('submits whole numbers', () => {
    expect(scoresForRun(stats({ meters: 87.9, score: 1234.6 }), true)).toEqual([
      { id: 'wobby.best_distance', value: 87 },
      { id: 'wobby.daily_course', value: 1234 },
    ]);
  });
});

describe('without the native module', () => {
  it('is unavailable and every call resolves quietly', async () => {
    const gc = load();
    expect(mockRequireOptional).toHaveBeenCalledWith('GameCenter');
    expect(gc.gcAvailable()).toBe(false);
    await expect(gc.gcAuthenticate()).resolves.toBe(false);
    await expect(gc.gcSubmit('wobby.best_distance', 10)).resolves.toBe(false);
    await expect(gc.gcShow()).resolves.toBeUndefined();
    await expect(gc.gcShow('wobby.daily_course')).resolves.toBeUndefined();
  });
});

describe('with the native module', () => {
  const native = () => ({
    authenticate: jest.fn(async () => true),
    isAuthenticated: jest.fn(() => true),
    submitScore: jest.fn(async () => undefined),
    showLeaderboard: jest.fn(async () => undefined),
  });

  it('is available on iOS and forwards the calls', async () => {
    const mod = native();
    mockRequireOptional.mockReturnValue(mod);
    const gc = load();
    expect(gc.gcAvailable()).toBe(true);
    await expect(gc.gcAuthenticate()).resolves.toBe(true);
    await expect(gc.gcSubmit('wobby.best_distance', 42)).resolves.toBe(true);
    expect(mod.submitScore).toHaveBeenCalledWith('wobby.best_distance', 42);
    await gc.gcShow('wobby.daily_course');
    expect(mod.showLeaderboard).toHaveBeenCalledWith('wobby.daily_course');
    await gc.gcShow();
    expect(mod.showLeaderboard).toHaveBeenLastCalledWith(null);
  });

  it('never throws when the native calls fail', async () => {
    const mod = native();
    mod.authenticate.mockRejectedValue(new Error('no'));
    mod.submitScore.mockRejectedValue(new Error('offline'));
    mod.showLeaderboard.mockRejectedValue(new Error('no view controller'));
    mockRequireOptional.mockReturnValue(mod);
    const gc = load();
    await expect(gc.gcAuthenticate()).resolves.toBe(false);
    await expect(gc.gcSubmit('wobby.best_distance', 1)).resolves.toBe(false);
    await expect(gc.gcShow()).resolves.toBeUndefined();
  });

  it('is unavailable off iOS', async () => {
    mockPlatform.OS = 'android';
    mockRequireOptional.mockReturnValue(native());
    const gc = load();
    expect(gc.gcAvailable()).toBe(false);
    await expect(gc.gcAuthenticate()).resolves.toBe(false);
  });
});

describe('gcSeedBestDistance', () => {
  const memory = (initial: Record<string, string> = {}) => {
    const data: Record<string, string> = { ...initial };
    return {
      data,
      getItem: jest.fn(async (k: string) => data[k] ?? null),
      setItem: jest.fn(async (k: string, v: string) => {
        data[k] = v;
      }),
    };
  };
  const withNative = (submit: () => Promise<void>) => {
    const mod = {
      authenticate: jest.fn(async () => true),
      isAuthenticated: jest.fn(() => true),
      submitScore: jest.fn(submit),
      showLeaderboard: jest.fn(async () => undefined),
    };
    mockRequireOptional.mockReturnValue(mod);
    return { mod, gc: load() };
  };

  it('posts the best distance once and records it', async () => {
    const { mod, gc } = withNative(async () => undefined);
    const store = memory();
    await expect(gc.gcSeedBestDistance(321, store)).resolves.toBe(true);
    expect(mod.submitScore).toHaveBeenCalledWith('wobby.best_distance', 321);
    expect(store.data[gc.GC_SEEDED_KEY]).toBe('1');
    await expect(gc.gcSeedBestDistance(321, store)).resolves.toBe(true);
    expect(mod.submitScore).toHaveBeenCalledTimes(1);
  });

  it('does not record the seed when the submission fails, so it is retried', async () => {
    const { mod, gc } = withNative(async () => {
      throw new Error('offline');
    });
    const store = memory();
    await expect(gc.gcSeedBestDistance(321, store)).resolves.toBe(false);
    expect(store.setItem).not.toHaveBeenCalled();
    mod.submitScore.mockImplementation(async () => undefined);
    await expect(gc.gcSeedBestDistance(321, store)).resolves.toBe(true);
    expect(store.data[gc.GC_SEEDED_KEY]).toBe('1');
  });

  it('does not record the seed without Game Center', async () => {
    const gc = load();
    const store = memory();
    await expect(gc.gcSeedBestDistance(321, store)).resolves.toBe(false);
    expect(store.setItem).not.toHaveBeenCalled();
  });

  it('records a zero best without submitting', async () => {
    const { mod, gc } = withNative(async () => undefined);
    const store = memory();
    await expect(gc.gcSeedBestDistance(0, store)).resolves.toBe(true);
    expect(mod.submitScore).not.toHaveBeenCalled();
    expect(store.data[gc.GC_SEEDED_KEY]).toBe('1');
  });

  it('reports failure when storage throws', async () => {
    const { gc } = withNative(async () => undefined);
    const store = memory();
    store.getItem.mockRejectedValue(new Error('disk'));
    await expect(gc.gcSeedBestDistance(321, store)).resolves.toBe(false);
  });
});
