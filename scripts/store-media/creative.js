#!/usr/bin/env node
// App Store creative assets (iOS 27) into store/apple/creative/: the product page header, one image
// without text for every language, and a search results image per language. They are not part of
// EAS Metadata; upload them in App Store Connect (Header and Search Results tab of the version).
//   node scripts/store-media/creative.js         header and every language
//   node scripts/store-media/creative.js ja th   header and only these
const fs = require('fs');
const { execFileSync } = require('child_process');
const path = require('path');
const { ROOT, WORK } = require('./paths');
const { open, settle } = require('./lib');
const { startRun } = require('./shots');
const { composeSearch } = require('./compose');
const { SEED, SHOTS } = require('./scenes');
const CAPTIONS = require('./captions');

const OUT = path.join(ROOT, 'store/apple/creative');
const folder = (lang) => (lang === 'en' ? 'en-US' : lang);
/** The baby flamingos following along */
const SCENE_T = SHOTS.find(([name]) => name === '3-chicks')[1];

/**
 * A game scene with the HUD and controls hidden: the run is frozen and drawn in title-screen mode,
 * which leaves the HUD out, and only the game canvas stays visible.
 */
async function scene(width, height, dsf, out, type) {
  const { browser, page, errors } = await open({ lang: 'en', width, height, dsf, seed: SEED });
  await page.waitForTimeout(2000);
  await startRun(page, 'en');
  await page.evaluate((t) => globalThis.__wobbyFF(1e6, (s) => s.t >= t), SCENE_T);
  await page.evaluate(() => {
    globalThis.__wobbyFrozen = true;
    globalThis.__wobby.sim.value.mode = 0;
    const canvases = [...document.querySelectorAll('canvas')];
    const game = canvases.reduce((a, b) => (b.width * b.height > a.width * a.height ? b : a));
    document.body.style.visibility = 'hidden';
    game.style.visibility = 'visible';
  });
  await settle(page);
  await settle(page);
  await page.waitForTimeout(150);
  await page.screenshot({ path: out, type, ...(type === 'jpeg' ? { quality: 93 } : {}) });
  if (errors.length) console.log(errors.join('\n'));
  await browser.close();
}

(async () => {
  const langs = process.argv.slice(2);
  fs.mkdirSync(path.join(OUT, 'search'), { recursive: true });
  // Header: 3840x1646 (21:9), no text, so one image serves every language. Apple takes only PNG
  // here, and without an alpha channel, which the browser's PNG has.
  const raw = path.join(WORK, 'header-scene.png');
  await scene(1920, 823, 2, raw, 'png');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-pix_fmt', 'rgb24', path.join(OUT, 'header.png')]);
  console.log('header: done');
  // Search results: the same scene at 3840x2560 (3:2) under each language's name and subtitle
  const bg = path.join(WORK, 'search-scene.png');
  await scene(1920, 1280, 2, bg, 'png');
  for (const lang of langs.length ? langs : Object.keys(CAPTIONS)) {
    await composeSearch(lang, bg, path.join(OUT, 'search', `${folder(lang)}.jpg`));
    console.log(`${lang}: done`);
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
