import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeWav, bridgeDropouts } from '../src/shared/reference-analyzer.js';
import { createWave, floatToPcm16 } from '../src/shared/wav.js';
import { SAMPLE_RATE } from '../src/shared/voice-analyzer.js';

function toneWav(frequency, seconds, level = 0.3) {
  const n = Math.trunc(SAMPLE_RATE * seconds);
  const f = new Float32Array(n);
  for (let i = 0; i < n; i++) f[i] = Math.sin((2 * Math.PI * frequency * i) / SAMPLE_RATE) * level;
  return createWave(floatToPcm16(f));
}

test('analyzeWav summarizes a sustained tone', () => {
  const summary = analyzeWav(toneWav(200, 2));
  assert.ok(Math.abs(summary.meanPitch - 200) < 7, `mean ${summary.meanPitch}`);
  assert.ok(summary.pitchSpan < 0.5);
  assert.ok(summary.stabilityCents < 30);
  assert.ok(summary.meanConfidence > 0.9);
  assert.equal(summary.pitchSeries.length, Math.trunc((SAMPLE_RATE * 2 - 4096) / 2048) + 1);
  assert.ok(summary.pitchSeries.every((p) => p > 0));
});

test('analyzeWav rejects silence', () => {
  assert.throws(() => analyzeWav(createWave(new Int16Array(SAMPLE_RATE))), /Not enough clear voiced speech/);
});

test('bridgeDropouts fills short compatible gaps only', () => {
  assert.deepEqual(bridgeDropouts([200, 0, 0, 220]), [200, 200 + 20 / 3, 200 + 40 / 3, 220]);
  // Six missing frames exceed the ~230 ms limit.
  assert.deepEqual(bridgeDropouts([200, 0, 0, 0, 0, 0, 0, 200]), [200, 0, 0, 0, 0, 0, 0, 200]);
  // Pitch jump above five semitones is a real gap.
  assert.deepEqual(bridgeDropouts([100, 0, 200]), [100, 0, 200]);
  // Trailing gap is left alone.
  assert.deepEqual(bridgeDropouts([100, 0, 0]), [100, 0, 0]);
});
