import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createWave, floatToPcm16, parseWave, sliceWave } from '../src/shared/wav.js';

test('createWave writes a canonical 44-byte header and round-trips samples', () => {
  const pcm = new Int16Array([0, 1000, -1000, 32767, -32768]);
  const wav = createWave(pcm);
  assert.equal(wav.length, 44 + pcm.length * 2);
  assert.equal(String.fromCharCode(...wav.subarray(0, 4)), 'RIFF');
  assert.equal(String.fromCharCode(...wav.subarray(8, 12)), 'WAVE');
  const parsed = parseWave(wav);
  assert.equal(parsed.sampleRate, 44100);
  assert.equal(parsed.samples.length, pcm.length);
  assert.ok(Math.abs(parsed.samples[1] - 1000 / 32768) < 1e-6);
});

test('floatToPcm16 clamps out-of-range samples', () => {
  const pcm = floatToPcm16(new Float32Array([2, -2, 0.5]));
  assert.deepEqual(Array.from(pcm), [32767, -32767, 16383]);
});

test('sliceWave keeps the header and updates chunk sizes', () => {
  const pcm = new Int16Array(1000).map((_, i) => i);
  const wav = createWave(pcm);
  const half = sliceWave(wav, 0.25, 0.75);
  assert.equal(half.length, 44 + 1000);
  const view = new DataView(half.buffer);
  assert.equal(view.getUint32(4, true), half.length - 8);
  assert.equal(view.getUint32(40, true), 1000);
  assert.equal(parseWave(half).samples.length, 500);
  assert.equal(view.getInt16(44, true), 250);
});

test('sliceWave returns the original when the range is empty', () => {
  const wav = createWave(new Int16Array(10));
  assert.equal(sliceWave(wav, 0.5, 0.5), wav);
});

test('parseWave averages stereo input and skips unknown chunks', () => {
  const frames = 4;
  const bytes = new Uint8Array(12 + 8 + 16 + 8 + 4 + 8 + frames * 4);
  const v = new DataView(bytes.buffer);
  const ascii = (o, t) => { for (let i = 0; i < t.length; i++) bytes[o + i] = t.charCodeAt(i); };
  ascii(0, 'RIFF'); v.setUint32(4, bytes.length - 8, true); ascii(8, 'WAVE');
  ascii(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, 44100, true); v.setUint32(28, 44100 * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true);
  ascii(36, 'LIST'); v.setUint32(40, 4, true);
  ascii(48, 'data'); v.setUint32(52, frames * 4, true);
  for (let i = 0; i < frames; i++) { v.setInt16(56 + i * 4, 1000, true); v.setInt16(58 + i * 4, 3000, true); }
  const parsed = parseWave(bytes);
  assert.equal(parsed.samples.length, frames);
  assert.ok(Math.abs(parsed.samples[0] - 2000 / 32768) < 1e-6);
});

test('parseWave rejects non-PCM and wrong sample rates', () => {
  assert.throws(() => parseWave(new Uint8Array(10)), /Unsupported/);
  const wav = createWave(new Int16Array(10), 48000);
  assert.throws(() => parseWave(wav), /Unexpected audio format/);
});

test('sliceWave handles ffmpeg-style WAVs with a LIST chunk before data', () => {
  const pcm = new Int16Array(1000).map((_, i) => i);
  const base = createWave(pcm);
  const info = new Uint8Array([...'LIST'].map((c) => c.charCodeAt(0)).concat([4, 0, 0, 0], [...'INFO'].map((c) => c.charCodeAt(0))));
  const wav = new Uint8Array(base.length + info.length);
  wav.set(base.subarray(0, 36), 0);
  wav.set(info, 36);
  wav.set(base.subarray(36), 36 + info.length);
  new DataView(wav.buffer).setUint32(4, wav.length - 8, true);
  const half = sliceWave(wav, 0.25, 0.75);
  assert.equal(half.length, 44 + 1000);
  assert.equal(String.fromCharCode(...half.subarray(36, 40)), 'data');
  const parsed = parseWave(half).samples;
  assert.equal(parsed.length, 500);
  assert.ok(Math.abs(parsed[0] - 250 / 32768) < 1e-9);
});
