// Launches the packaged-in-dev Electron app, clicks through every tab, and
// writes screenshots to test/smoke/out. Not part of `npm test`; run with
//   xvfb-run -a node test/smoke/electron-smoke.mjs
// Requires playwright-core (dev dependency) and a display (real or Xvfb).

import { _electron as electron } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = path.join(root, 'test', 'smoke', 'out');
fs.mkdirSync(out, { recursive: true });

const errors = [];
const app = await electron.launch({
  args: [root, '--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
  env: { ...process.env, ELECTRON_ENABLE_LOGGING: '1' },
});
const page = await app.firstWindow();
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
page.on('pageerror', (error) => errors.push(String(error)));
await page.waitForSelector('#liveChart');
await page.waitForTimeout(500);

for (const tab of ['practice', 'reference', 'language', 'appendix', 'settings']) {
  await page.click(`.tab[data-tab="${tab}"]`);
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(out, `${tab}.png`), fullPage: false });
}

// Language switch exercises every applyLanguage path.
for (const index of [1, 2, 3, 4, 5, 6, 0]) {
  await page.selectOption('#language', String(index));
  await page.click('.tab[data-tab="language"]');
  for (const lang of [0, 1, 2, 3, 4, 5, 6]) await page.click(`#langSelectors .selector:nth-child(${lang + 1})`);
  await page.click('.tab[data-tab="appendix"]');
}
await page.selectOption('#language', '1');
await page.click('.tab[data-tab="practice"]');
await page.screenshot({ path: path.join(out, 'practice-ja.png') });
await page.selectOption('#language', '0');

// Start a session against the fake microphone, record a short take, then replay it.
await page.click('#listenButton');
await page.waitForTimeout(1500);
const status = await page.textContent('#status');
await page.click('.btn-take[data-action="record"][data-take="0"]');
await page.waitForTimeout(1200);
await page.click('.btn-take[data-action="record"][data-take="0"]');
await page.waitForTimeout(300);
const takeLine = await page.textContent('#takeLine1-0');
await page.screenshot({ path: path.join(out, 'practice-live.png') });
await page.click('.btn-take[data-action="replay"][data-take="0"]');
await page.waitForTimeout(600);
const replayStatus = await page.textContent('#status');
await page.click('.tab[data-tab="settings"]');
await page.waitForTimeout(300);
const tools = await page.textContent('#toolsStatus');
await page.screenshot({ path: path.join(out, 'settings-after-session.png') });

// Reference pipeline through IPC: ffmpeg + the analysis worker on a synthetic
// 200 Hz tone. Skipped when ffmpeg is not available.
const { createWave, floatToPcm16 } = await import('../../src/shared/wav.js');
const toneSamples = new Float32Array(44100 * 3);
for (let i = 0; i < toneSamples.length; i++) toneSamples[i] = Math.sin((2 * Math.PI * 200 * i) / 44100) * 0.3;
const tonePath = path.join(out, 'tone.wav');
fs.writeFileSync(tonePath, createWave(floatToPcm16(toneSamples)));
const pipeline = await page.evaluate(async (filePath) => {
  const info = await window.vtx.paths();
  if (!info.tools.ffmpeg) return { skipped: true };
  const r = await window.vtx.analyzeReference({ filePath, start: 1, end: 3 });
  return { meanPitch: r.summary.meanPitch, frames: r.summary.pitchSeries.length, wavBytes: r.wav.length, duration: r.duration };
}, tonePath);

await app.close();

console.log('status while listening :', status);
console.log('take summary           :', takeLine);
console.log('status after replay    :', replayStatus);
console.log('tools                  :', tools.split('\n')[0]);
if (pipeline.skipped) console.log('reference pipeline     : skipped (no ffmpeg)');
else {
  console.log('reference pipeline     :', JSON.stringify(pipeline));
  if (Math.abs(pipeline.meanPitch - 200) > 7 || pipeline.duration !== 2 || pipeline.wavBytes < 44100 * 2 * 2) { console.error('Reference pipeline produced unexpected output'); process.exit(1); }
}
if (errors.length > 0) { console.error('Renderer errors:\n' + errors.join('\n')); process.exit(1); }
console.log('Smoke test passed; screenshots in', out);

