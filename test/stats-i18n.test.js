import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeFrames, percentile, formatClock, cents } from '../src/shared/stats.js';
import { L, setUiLanguage, uiLanguage, LANGUAGES } from '../src/shared/i18n.js';
import { terminologySections, languageContent, genderContent, DRILLS } from '../src/shared/content.js';

const frame = (pitch, extra = {}) => ({ pitch, loudnessDb: -20, brightness: 0.4, clarity: 0.8, fryActivity: 0.1, vocalWeight: 0.5, nasalResonance: 0.2, ...extra });

test('summarizeFrames matches the take-view statistics', () => {
  const frames = [frame(0), frame(100), frame(200), frame(300), frame(0)];
  const s = summarizeFrames(frames);
  assert.equal(s.voicedCount, 3);
  assert.equal(s.median, 200);
  assert.equal(s.p10, 100);
  // (3 - 1) * 0.9 truncates to index 1, matching the original C# indexing.
  assert.equal(s.p90, 200);
  assert.equal(s.voicedPercent, 60);
  assert.ok(Math.abs(s.stability - stdDevOf([100, 200, 300].map(cents))) < 1e-9);
  assert.ok(Math.abs(s.brightness - 0.4) < 1e-12);
});

function stdDevOf(values) {
  const m = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(values.reduce((a, v) => a + (v - m) ** 2, 0) / values.length);
}

test('percentile uses the original truncating index', () => {
  assert.equal(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.1), 1);
  assert.equal(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.9), 9);
  assert.equal(percentile([], 0.5), 0);
});

test('formatClock pads minutes and seconds', () => {
  assert.equal(formatClock(0), '00:00');
  assert.equal(formatClock(65.9), '01:05');
});

test('L falls back to English for languages without a translation', () => {
  setUiLanguage(1);
  assert.equal(L('en', 'ja'), 'ja');
  setUiLanguage(3);
  assert.equal(L('en', 'ja'), 'en');
  assert.equal(L('en', 'ja', 'zh', 'uk'), 'uk');
  setUiLanguage(99);
  assert.equal(uiLanguage(), LANGUAGES.length - 1);
  setUiLanguage(0);
});

test('content is available for every UI and speech language', () => {
  for (let ui = 0; ui < LANGUAGES.length; ui++) {
    setUiLanguage(ui);
    assert.equal(terminologySections().length, 5);
    for (const section of terminologySections()) assert.ok(section.items.length >= 5);
    for (let lang = 0; lang < 7; lang++) {
      assert.equal(languageContent(lang).length, 5);
      assert.equal(genderContent(lang).length, 4);
    }
  }
  setUiLanguage(0);
  assert.equal(DRILLS.length, 7);
});
