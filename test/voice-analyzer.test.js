// Port of LiltVoice.SelfTest/Program.cs plus a few extra checks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, SAMPLE_RATE } from '../src/shared/voice-analyzer.js';

export function sine(frequency, level = 0.3, length = 4096) {
  const data = new Float32Array(length);
  for (let i = 0; i < length; i++) data[i] = Math.sin((2 * Math.PI * frequency * i) / SAMPLE_RATE) * level;
  return data;
}

test('silence produces no pitch', () => {
  const silence = analyze(new Float32Array(4096));
  assert.equal(silence.pitch, 0);
});

test('detects 100/170/220/330 Hz tones within 3.5%', () => {
  for (const expected of [100, 170, 220, 330]) {
    const result = analyze(sine(expected), 0.57);
    assert.ok(Math.abs(result.pitch - expected) <= expected * 0.035, `${expected} Hz detected as ${result.pitch.toFixed(1)} Hz`);
  }
});

test('below-gate tone is rejected', () => {
  const quiet = analyze(sine(200, 0.0001), 0.57);
  assert.equal(quiet.pitch, 0);
  assert.ok(quiet.loudnessDb < -60);
});

test('short buffers return empty metrics', () => {
  const m = analyze(new Float32Array(512));
  assert.equal(m.pitch, 0);
  assert.equal(m.vocalWeight, 0.5);
});

test('live buffers of 2048 samples still resolve pitch', () => {
  const r = analyze(sine(170, 0.3, 2048), 0.57);
  assert.ok(Math.abs(r.pitch - 170) <= 170 * 0.035, `got ${r.pitch}`);
});

test('metrics are bounded', () => {
  const m = analyze(sine(140), 0.57);
  for (const key of ['brightness', 'clarity', 'fryActivity', 'vocalWeight', 'nasalResonance', 'formantConfidence']) {
    assert.ok(m[key] >= 0 && m[key] <= 1, `${key}=${m[key]}`);
  }
  assert.ok(m.f1 >= 250 && m.f1 <= 1000);
  assert.ok(m.f2 >= 900 && m.f2 <= 2500);
  assert.ok(m.f3 >= 1800 && m.f3 <= 3500);
});
