// Port of LiltVoice/VoiceAnalyzer.cs. Pure functions, no platform dependencies,
// so the same code runs in the renderer (live microphone), the main process
// (reference media), and the test suite.

export const SAMPLE_RATE = 44100;

/**
 * @typedef {object} VoiceMetrics
 * @property {number} pitch            F0 in Hz, 0 when unvoiced or rejected
 * @property {number} loudnessDb       RMS level in dBFS
 * @property {number} brightness       0..1 spectral-centroid proxy
 * @property {number} clarity          0..1 autocorrelation periodicity
 * @property {number} fryActivity      0..1
 * @property {number} vocalWeight      0..1 (0.5 when unvoiced)
 * @property {number} nasalResonance   0..1
 * @property {number} f1
 * @property {number} f2
 * @property {number} f3
 * @property {number} formantConfidence 0..1
 */

/** @returns {VoiceMetrics} */
export function emptyMetrics(loudnessDb = 0) {
  return { pitch: 0, loudnessDb, brightness: 0, clarity: 0, fryActivity: 0, vocalWeight: 0.5, nasalResonance: 0, f1: 0, f2: 0, f3: 0, formantConfidence: 0 };
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/**
 * Analyze one frame of mono float samples (-1..1) at 44.1 kHz.
 * @param {Float32Array|number[]} input
 * @param {number} sensitivity 0..1 microphone sensitivity slider
 * @param {boolean} referenceMode relaxed periodicity thresholds for normalized media
 * @returns {VoiceMetrics}
 */
export function analyze(input, sensitivity = 0.57, referenceMode = false) {
  const n = input.length;
  if (n < 1024) return emptyMetrics();

  let mean = 0;
  for (let i = 0; i < n; i++) mean += input[i];
  mean /= n;

  const signal = new Float64Array(n);
  let energy = 0;
  const twoPiOverN1 = (2 * Math.PI) / (n - 1);
  for (let i = 0; i < n; i++) {
    const s = (input[i] - mean) * (0.5 - 0.5 * Math.cos(twoPiOverN1 * i));
    signal[i] = s;
    energy += s * s;
  }
  const rms = Math.sqrt(energy / n);
  const db = 20 * Math.log10(Math.max(rms, 1e-7));
  sensitivity = clamp(sensitivity, 0, 1);
  // Slider range: -46 dBFS at minimum through -60 dBFS at maximum.
  const levelGate = -46 - sensitivity * 14;
  if (db < levelGate) return { ...emptyMetrics(db), vocalWeight: 0.5 };

  // Connected speech above 350 Hz is uncommon and the old 400 Hz edge
  // attracted harmonic/noise false positives from the shortest lag.
  const minLag = Math.trunc(SAMPLE_RATE / 350);
  const maxLag = Math.trunc(SAMPLE_RATE / 70);
  let bestLag = 0;
  let best = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let cross = 0, a = 0, b = 0;
    const limit = n - lag;
    for (let i = 0; i < limit; i++) {
      const x = signal[i], y = signal[i + lag];
      cross += x * y;
      a += x * x;
      b += y * y;
    }
    const corr = cross / Math.sqrt(Math.max(a * b, 1e-12));
    if (corr > best && (lag === minLag || corr > 0.45)) { best = corr; bestLag = lag; }
  }
  const candidate = bestLag > 0 ? SAMPLE_RATE / bestLag : 0;
  // Higher sensitivity lowers periodicity requirements modestly while
  // preserving the stronger upper-pitch rejection.
  const requiredConfidence = referenceMode
    ? 0.43 + (candidate > 320 ? 0.06 : 0)
    : 0.58 - sensitivity * 0.09 + (candidate > 320 ? 0.09 : 0);
  const pitch = best > requiredConfidence && candidate <= 350 ? candidate : 0;

  let weighted = 0, total = 0;
  for (let freq = 250; freq <= 4000; freq += 250) {
    const power = goertzel(signal, freq);
    weighted += freq * power;
    total += power;
  }
  const centroid = total > 0 ? weighted / total : 0;
  const brightness = clamp((centroid - 700) / 1800, 0, 1);

  // H1-H2 is used here as a microphone-relative proxy for spectral tilt.
  // Lower H1-H2 generally corresponds to a firmer/heavier source quality.
  let h1h2 = 0;
  if (pitch > 0) {
    const h1 = Math.sqrt(Math.max(goertzel(signal, pitch), 1e-12));
    const h2 = Math.sqrt(Math.max(goertzel(signal, pitch * 2), 1e-12));
    h1h2 = 20 * Math.log10(h1 / h2);
  }
  const weight = pitch > 0 ? clamp((10 - h1h2) / 22, 0, 1) : 0.5;
  // Fry requires a cluster of low F0, irregular/weak periodicity, and a
  // relatively firm spectral source. Temporal smoothing happens in the UI.
  const lowPitch = pitch > 0 ? clamp((125 - pitch) / 55, 0, 1) : 0;
  const irregularity = pitch > 0 ? clamp((0.72 - best) / 0.24, 0, 1) : 0;
  const fry = clamp(lowPitch * 0.55 + irregularity * 0.3 + weight * 0.15, 0, 1);
  // Single-microphone nasal-resonance proxy. Nasal coupling commonly adds
  // low-frequency poles while damping the first-formant region. This is
  // deliberately relative and vowel/microphone dependent, not nasalance.
  let nasalLow = 0, oralF1 = 0;
  for (let f = 250; f <= 600; f += 50) nasalLow += goertzel(signal, f);
  for (let f = 700; f <= 1300; f += 75) oralF1 += goertzel(signal, f);
  const nasalRatioDb = 10 * Math.log10((nasalLow + 1e-12) / (oralF1 + 1e-12));
  const nasality = pitch > 0 ? clamp((nasalRatioDb + 7) / 18, 0, 1) : 0;
  const [f1, f1q] = spectralPeak(signal, 250, 1000, 25);
  const [f2, f2q] = spectralPeak(signal, 900, 2500, 35);
  const [f3, f3q] = spectralPeak(signal, 1800, 3500, 40);
  const formantConfidence = pitch > 0 ? clamp(((f1q + f2q + f3q) / 3) * best, 0, 1) : 0;
  return { pitch, loudnessDb: db, brightness, clarity: best, fryActivity: fry, vocalWeight: weight, nasalResonance: nasality, f1, f2, f3, formantConfidence };
}

function spectralPeak(data, min, max, step) {
  let peakFreq = min, peakPower = -Infinity, sum = 0, count = 0;
  for (let f = min; f <= max; f += step) {
    const p = goertzel(data, f);
    if (p > peakPower) { peakPower = p; peakFreq = f; }
    sum += p; count++;
  }
  const mean = sum / count;
  return [peakFreq, clamp((peakPower / Math.max(mean, 1e-12) - 1) / 8, 0, 1)];
}

function goertzel(data, frequency) {
  const coeff = 2 * Math.cos((2 * Math.PI * frequency) / SAMPLE_RATE);
  let s1 = 0, s2 = 0;
  for (let i = 0; i < data.length; i++) {
    const s0 = data[i] + coeff * s1 - s2;
    s2 = s1;
    s1 = s0;
  }
  return s1 * s1 + s2 * s2 - coeff * s1 * s2;
}
