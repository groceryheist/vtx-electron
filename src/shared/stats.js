// Small numeric helpers shared by the dashboard, take views, and reference analysis.

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function mean(values) {
  if (values.length === 0) return 0;
  let s = 0;
  for (const v of values) s += v;
  return s / values.length;
}

export function stdDev(values) {
  if (values.length === 0) return 0;
  const m = mean(values);
  let s = 0;
  for (const v of values) s += (v - m) * (v - m);
  return Math.sqrt(s / values.length);
}

export function sorted(values) {
  return Array.from(values).sort((a, b) => a - b);
}

/** Matches the C# `ordered[(int)((ordered.Length - 1) * fraction)]` indexing. */
export function percentile(sortedValues, fraction) {
  if (sortedValues.length === 0) return 0;
  return sortedValues[Math.trunc((sortedValues.length - 1) * fraction)];
}

export const semitones = (hz) => 12 * Math.log2(hz / 100);
export const cents = (hz) => 1200 * Math.log2(hz / 100);

/** Summary metrics for a list of analyzer frames (a recorded take). */
export function summarizeFrames(frames) {
  const voiced = frames.filter((f) => f.pitch > 0);
  const pitches = sorted(voiced.map((f) => f.pitch));
  const median = pitches.length > 0 ? pitches[Math.trunc(pitches.length / 2)] : 0;
  const p10 = percentile(pitches, 0.1);
  const p90 = percentile(pitches, 0.9);
  const voicedPercent = frames.length > 0 ? (voiced.length * 100) / frames.length : 0;
  const stability = stdDev(pitches.map(cents));
  const avg = (key) => (voiced.length > 0 ? mean(voiced.map((f) => f[key])) : 0);
  return {
    voicedCount: voiced.length,
    median, p10, p90, voicedPercent, stability,
    brightness: avg('brightness'),
    weight: avg('vocalWeight'),
    fry: avg('fryActivity'),
    nasality: avg('nasalResonance'),
    confidence: avg('clarity'),
  };
}

export const pad2 = (n) => String(n).padStart(2, '0');
export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.trunc(totalSeconds));
  return `${pad2(Math.trunc(s / 60))}:${pad2(s % 60)}`;
}
