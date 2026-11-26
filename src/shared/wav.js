// 16-bit PCM WAV helpers. Port of MainForm.CreateWave, ReferencePanel.SliceWave,
// and the RIFF reader in ReferenceAnalyzer.AnalyzeWav.

import { SAMPLE_RATE } from './voice-analyzer.js';

const HEADER = 44;

/** Float samples (-1..1) -> 16-bit PCM. */
export function floatToPcm16(samples) {
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i] < -1 ? -1 : samples[i] > 1 ? 1 : samples[i];
    pcm[i] = Math.trunc(s * 32767);
  }
  return pcm;
}

/** Mono 16-bit PCM -> WAV file bytes. */
export function createWave(pcm, sampleRate = SAMPLE_RATE) {
  const dataBytes = pcm.length * 2;
  const buffer = new ArrayBuffer(HEADER + dataBytes);
  const view = new DataView(buffer);
  const ascii = (offset, text) => { for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i)); };
  ascii(0, 'RIFF'); view.setUint32(4, 36 + dataBytes, true); ascii(8, 'WAVE');
  ascii(12, 'fmt '); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  ascii(36, 'data'); view.setUint32(40, dataBytes, true);
  for (let i = 0; i < pcm.length; i++) view.setInt16(HEADER + i * 2, pcm[i], true);
  return new Uint8Array(buffer);
}

/**
 * Cut a 16-bit PCM WAV to the [start, end] fraction of its data. Walks the RIFF
 * chunks, so extra chunks (e.g. the LIST/INFO chunk ffmpeg writes) are handled;
 * the result is a canonical 44-byte-header WAV.
 */
export function sliceWave(wav, start, end) {
  if (wav.length <= HEADER) return wav;
  const src = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const tag = (o) => String.fromCharCode(wav[o], wav[o + 1], wav[o + 2], wav[o + 3]);
  let fmtOffset = -1, dataOffset = -1, dataLength = 0;
  for (let pos = 12; pos + 8 <= wav.length;) {
    const id = tag(pos);
    const len = src.getUint32(pos + 4, true);
    if (id === 'fmt ') fmtOffset = pos + 8;
    else if (id === 'data') { dataOffset = pos + 8; dataLength = Math.min(len, wav.length - dataOffset); break; }
    pos += 8 + len + (len & 1);
  }
  if (fmtOffset < 0 || dataOffset < 0) return wav;
  const blockAlign = src.getUint16(fmtOffset + 12, true) || 2;
  const clampFrac = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const align = (n) => n - (n % blockAlign);
  const from = dataOffset + align(Math.trunc(dataLength * clampFrac(start)));
  const to = dataOffset + align(Math.trunc(dataLength * clampFrac(end)));
  if (to <= from) return wav;
  const result = new Uint8Array(HEADER + to - from);
  const view = new DataView(result.buffer);
  const ascii = (offset, text) => { for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i)); };
  ascii(0, 'RIFF'); view.setUint32(4, result.length - 8, true); ascii(8, 'WAVE');
  ascii(12, 'fmt '); view.setUint32(16, 16, true);
  result.set(wav.subarray(fmtOffset, fmtOffset + 16), 20);
  ascii(36, 'data'); view.setUint32(40, result.length - HEADER, true);
  result.set(wav.subarray(from, to), HEADER);
  return result;
}

/**
 * Parse a RIFF/WAVE file into mono float samples. Requires 16-bit PCM at 44.1 kHz,
 * as produced by the ffmpeg normalization step; multi-channel input is averaged.
 * @param {Uint8Array} bytes
 * @returns {{ sampleRate: number, samples: Float32Array }}
 */
export function parseWave(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (offset) => String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
  if (bytes.length < 12 || tag(0) !== 'RIFF' || tag(8) !== 'WAVE') throw new Error('Unsupported audio file.');
  let channels = 1, rate = SAMPLE_RATE, dataOffset = -1, dataLength = 0;
  let pos = 12;
  while (pos + 8 <= bytes.length) {
    const id = tag(pos);
    const len = view.getUint32(pos + 4, true);
    pos += 8;
    if (id === 'fmt ') {
      const format = view.getUint16(pos, true);
      channels = view.getUint16(pos + 2, true);
      rate = view.getUint32(pos + 4, true);
      const bits = view.getUint16(pos + 14, true);
      if (format !== 1 || bits !== 16) throw new Error('Expected 16-bit PCM audio.');
    } else if (id === 'data') {
      dataOffset = pos;
      dataLength = Math.min(len, bytes.length - pos);
      break;
    }
    pos += len + (len & 1);
  }
  if (dataOffset < 0 || rate !== SAMPLE_RATE) throw new Error('Unexpected audio format.');
  const frameBytes = channels * 2;
  const frames = Math.trunc(dataLength / frameBytes);
  const samples = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    let sum = 0;
    for (let c = 0; c < channels; c++) sum += view.getInt16(dataOffset + i * frameBytes + c * 2, true);
    samples[i] = sum / (32768 * channels);
  }
  return { sampleRate: rate, samples };
}
