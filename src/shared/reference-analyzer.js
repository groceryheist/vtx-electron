// Port of ReferenceAnalyzer.AnalyzeWav. Runs the same frame analyzer as the
// live microphone over a normalized WAV and returns summary metrics plus the
// pitch timeline used by the reference graph.

import { analyze } from './voice-analyzer.js';
import { parseWave } from './wav.js';
import { mean, stdDev, sorted, cents } from './stats.js';

const WINDOW = 4096;
const HOP = 2048;

/**
 * @typedef {object} ReferenceSummary
 * @property {number} meanPitch
 * @property {number} pitchSpan    semitones between the 10th and 90th percentile
 * @property {number} meanBrightness
 * @property {number} meanLevel
 * @property {number} meanConfidence
 * @property {number} stabilityCents
 * @property {number} meanFry
 * @property {number} meanWeight
 * @property {number} meanNasality
 * @property {number[]} pitchSeries one entry per hop; 0 marks an unvoiced frame
 */

/**
 * @param {Float32Array} mono 44.1 kHz float samples
 * @returns {ReferenceSummary}
 */
export function analyzeSamples(mono) {
  const pitches = [], timeline = [], bright = [], levels = [], confidence = [], fry = [], weight = [], nasality = [];
  // Reference media is already normalized and does not need the stricter
  // ambient-noise rejection used for a live microphone.
  for (let i = 0; i + WINDOW <= mono.length; i += HOP) {
    const m = analyze(mono.subarray(i, i + WINDOW), 0.72, true);
    timeline.push(m.pitch);
    if (m.pitch > 0) {
      pitches.push(m.pitch); bright.push(m.brightness); levels.push(m.loudnessDb); confidence.push(m.clarity);
      fry.push(m.fryActivity); weight.push(m.vocalWeight); nasality.push(m.nasalResonance);
    }
  }
  bridgeDropouts(timeline);
  if (pitches.length < 3) throw new Error('Not enough clear voiced speech in this segment.');
  const ordered = sorted(pitches);
  const low = ordered[Math.trunc(ordered.length * 0.1)];
  const high = ordered[Math.trunc(ordered.length * 0.9)];
  const centValues = pitches.map(cents);
  return {
    meanPitch: mean(pitches),
    pitchSpan: 12 * Math.log2(high / low),
    meanBrightness: mean(bright),
    meanLevel: mean(levels),
    meanConfidence: mean(confidence),
    stabilityCents: stdDev(centValues),
    meanFry: mean(fry),
    meanWeight: mean(weight),
    meanNasality: mean(nasality),
    pitchSeries: timeline,
  };
}

/**
 * Bridge short detector dropouts (up to ~230 ms) when the pitches on both
 * sides are compatible. Longer unvoiced regions remain visible as real gaps
 * and preserve playback alignment. Mutates the array in place.
 */
export function bridgeDropouts(timeline) {
  for (let i = 1; i < timeline.length - 1; i++) {
    if (timeline[i] > 0 || timeline[i - 1] <= 0) continue;
    let missing = 0;
    while (i + missing < timeline.length && timeline[i + missing] <= 0 && missing < 5) missing++;
    if (i + missing >= timeline.length || timeline[i + missing] <= 0) continue;
    const left = timeline[i - 1], right = timeline[i + missing];
    if (Math.abs(12 * Math.log2(right / left)) > 5) continue;
    for (let j = 0; j < missing; j++) timeline[i + j] = left + ((right - left) * (j + 1)) / (missing + 1);
    i += missing - 1;
  }
  return timeline;
}

/** @param {Uint8Array} wavBytes */
export function analyzeWav(wavBytes) {
  return analyzeSamples(parseWave(wavBytes).samples);
}
