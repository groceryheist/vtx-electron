// Port of RecordingStudioPanel + TakeView: two-slot A/B recording UI.

import { L } from '../shared/i18n.js';
import { summarizeFrames, formatClock, clamp } from '../shared/stats.js';
import { prepareCanvas, drawContour } from './charts.js';

const $ = (id) => document.getElementById(id);
const letter = (index) => String.fromCharCode(65 + index);

/**
 * @typedef {object} RecordedTake
 * @property {Uint8Array} wav
 * @property {import('../shared/voice-analyzer.js').VoiceMetrics[]} frames
 * @property {number} duration seconds
 */

export class Studio {
  constructor({ onRecord, onReplay, onClear, onSave }) {
    this.takes = [null, null];
    this.progress = [-1, -1];
    this.recordingTake = -1;
    this.recordingStarted = 0;
    this.timer = 0;
    this.canvases = [$('takeCanvas-0'), $('takeCanvas-1')];
    this.buttons = {};
    for (const button of document.querySelectorAll('.btn-take')) {
      const take = Number(button.dataset.take);
      const action = button.dataset.action;
      this.buttons[`${action}${take}`] = button;
      const handler = { record: onRecord, replay: onReplay, clear: onClear, save: onSave }[action];
      button.addEventListener('click', () => handler(take));
    }
    this.applyLanguage();
  }

  setTake(index, take) {
    this.takes[index] = take;
    const enabled = take !== null;
    this.buttons[`replay${index}`].disabled = !enabled;
    this.buttons[`clear${index}`].disabled = !enabled;
    this.buttons[`save${index}`].disabled = !enabled;
    this.renderTake(index);
  }

  setRecording(index) {
    this.recordingTake = index;
    this.recordingStarted = performance.now();
    $('studioStatus').textContent = `RECORDING TAKE ${letter(index)}`;
    for (let i = 0; i < 2; i++) this.buttons[`record${i}`].textContent = i === index ? 'STOP' : `RECORD ${letter(i)}`;
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      if (this.recordingTake < 0) return;
      const elapsed = (performance.now() - this.recordingStarted) / 1000;
      const tenths = Math.trunc((elapsed % 1) * 10);
      $('studioStatus').textContent = `RECORDING TAKE ${letter(this.recordingTake)}  ${formatClock(elapsed)}.${tenths}`;
    }, 100);
  }

  stopRecording() {
    clearInterval(this.timer);
    this.recordingTake = -1;
    $('studioStatus').textContent = 'TAKE READY';
    for (let i = 0; i < 2; i++) this.buttons[`record${i}`].textContent = `RECORD ${letter(i)}`;
  }

  setPlaybackProgress(index, progress) {
    for (let i = 0; i < 2; i++) {
      const next = i === index ? progress : -1;
      if (this.progress[i] !== next) { this.progress[i] = next; this.renderTake(i); }
    }
  }

  applyLanguage() {
    $('studioHeading').textContent = L('A/B TAKE COMPARISON', 'A/B テイク比較', 'A/B 录音对比', 'ПОРІВНЯННЯ A/B', 'СРАВНЕНИЕ A/B', 'A/B 테이크 비교', 'COMPARACIÓN A/B');
    if (this.recordingTake < 0) $('studioStatus').textContent = 'RECORD · REVIEW · COMPARE · SAVE ONLY WHEN YOU CHOOSE';
  }

  renderAll() { this.renderTake(0); this.renderTake(1); }

  renderTake(index) {
    const take = this.takes[index];
    const line1 = $(`takeLine1-${index}`), line2 = $(`takeLine2-${index}`);
    const [ctx, width, height] = prepareCanvas(this.canvases[index]);
    if (take === null) { line1.textContent = 'EMPTY TAKE'; line1.classList.add('muted'); line2.textContent = ''; return; }
    line1.classList.remove('muted');
    const s = summarizeFrames(take.frames);
    line1.textContent = `${formatClock(take.duration)}   MEDIAN ${Math.round(s.median)} Hz   P10–P90 ${Math.round(s.p10)}–${Math.round(s.p90)} Hz   STABILITY ±${Math.round(s.stability)} ct   VOICED ${Math.round(s.voicedPercent)}%`;
    line2.textContent = s.voicedCount > 0 ? `BRIGHT ${Math.round(s.brightness * 100)}%   WEIGHT ${Math.round(s.weight * 100)}%   FRY ${Math.round(s.fry * 100)}%   NASAL ${Math.round(s.nasality * 100)}%   CONF ${Math.round(s.confidence * 100)}%` : '';
    const left = 4, right = width - 4, top = 4, bottom = height - 4;
    if (take.frames.length > 1) {
      const points = take.frames.map((f, i) => (f.pitch <= 0 ? null : { x: left + (i * (right - left)) / (take.frames.length - 1), y: bottom - clamp(((f.pitch - 70) / 300) * (bottom - top), 0, bottom - top) }));
      drawContour(ctx, points, '#fa3045', 2);
    }
    if (this.progress[index] >= 0) {
      const x = left + clamp(this.progress[index], 0, 1) * (right - left);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bottom); ctx.stroke();
    }
  }
}
