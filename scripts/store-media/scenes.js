// What gets captured. Times are simulation seconds of one seeded run played by the bot, so every
// language shows exactly the same moments. Re-pick them (node survey.js) after gameplay changes.
const DEG = Math.PI / 180;

module.exports = {
  SEED: 101,
  /** The bot lets the flamingo tip over here, then saves it with a flap (a "nice save") */
  DRAMA: [{ t0: 13.0, t1: 13.9, target: 64 * DEG }],
  /** Screenshots: [file name, sim time]. 6-skins and 7-start are menu screens. */
  SHOTS: [
    ['1-balance', 13.9],
    ['2-crab', 72.5],
    ['3-chicks', 126.6],
    ['4-fever', 101.75],
    ['5-gull', 192.9],
  ],
  SHOT_NAMES: ['1-balance', '2-crab', '3-chicks', '4-fever', '5-gull', '6-skins', '7-start'],
  /** Preview video clips: [start, end]. Clip N carries caption N. */
  CLIPS: [
    [11.9, 16.7],
    [71.3, 76.1],
    [91.3, 95.9],
    [100.2, 105.7],
    [152.0, 156.4],
  ],
  /**
   * Capture viewports. `canvas` is the App Store screenshot size, `frame` the game shot inside it
   * (it runs off the bottom edge, cropping the empty strip under the controls).
   */
  DEVICES: {
    iphone: { width: 956, height: 440, dsf: 3, folder: 'APP_IPHONE_67', canvas: [2868, 1320], caption: 262, frame: [2540, 1169] },
    ipad: { width: 1180, height: 885, dsf: 2, folder: 'APP_IPAD_PRO_3GEN_129', canvas: [2752, 2064], caption: 300, frame: [2400, 1800] },
    // iPhone Duo inner (open) and outer (closed) displays. Both share the one APP_IPHONE_DUO set on App
    // Store Connect, which holds 10 shots in all and matches files by name: the first `count` shots of
    // each, and a prefix on the outer ones.
    duo: { width: 951, height: 669, dsf: 3, folder: 'APP_IPHONE_DUO', count: 5, canvas: [2853, 2007], caption: 300, frame: [2460, 1731] },
    // Laid out at 4/3 size and saved at 2034x1398 (scale)
    duoOuter: { width: 678, height: 466, dsf: 3, folder: 'APP_IPHONE_DUO_OUTER', count: 5, prefix: 'outer-', canvas: [2712, 1864], caption: 262, frame: [2360, 1622], scale: 0.75 },
    // Google Play phone: laid out like the iPhone shots on a 16:9 canvas, saved at 1920x1080 (scale)
    android: { width: 900, height: 450, dsf: 3, canvas: [2880, 1620], caption: 262, frame: [2800, 1400], scale: 2 / 3 },
  },
};
