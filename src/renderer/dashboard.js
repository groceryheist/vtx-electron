// Port of the Dashboard control: live cards, pitch chart, quality trackers, drills.

import { isJapanese } from '../shared/i18n.js';
import { DRILLS } from '../shared/content.js';
import { clamp, semitones, cents, stdDev } from '../shared/stats.js';
import { prepareCanvas, drawPitchBands, drawContour, FONT } from './charts.js';

const $ = (id) => document.getElementById(id);

export function qualityCategory(value) { return value < 0.33 ? 'LOW' : value < 0.67 ? 'MOD' : 'HIGH'; }
export function setTracker(valueEl, barEl, value) {
  valueEl.textContent = `${qualityCategory(value)} ${Math.round(value * 100)}%`;
  barEl.style.width = `${clamp(value, 0, 1) * 100}%`;
}

export class Dashboard {
  constructor() {
    this.metrics = null;
    this.smoothedFry = 0;
    this.smoothedWeight = 0.5;
    this.smoothedNasality = 0;
    this.lastVoiced = -Infinity;
    this.history = []; // { time (ms), pitch }
    this.drillIndex = 0;
    this.canvas = $('liveChart');
    $('nextDrill').addEventListener('click', () => { this.drillIndex = (this.drillIndex + 1) % DRILLS.length; this.applyLanguage(); });
    this.applyLanguage();
  }

  push(value) {
    const now = performance.now();
    if (value.pitch > 0) {
      this.metrics = value;
      this.smoothedFry = this.smoothedFry * 0.82 + value.fryActivity * 0.18;
      this.smoothedWeight = this.smoothedWeight * 0.82 + value.vocalWeight * 0.18;
      this.smoothedNasality = this.smoothedNasality * 0.82 + value.nasalResonance * 0.18;
      this.lastVoiced = now;
      this.history.push({ time: now, pitch: value.pitch });
    } else if (now - this.lastVoiced > 6000) this.metrics = null;
    this.trim(now);
  }

  trim(now) { while (this.history.length > 0 && now - this.history[0].time > 30000) this.history.shift(); }

  reset() { this.metrics = null; this.history.length = 0; }

  applyLanguage() {
    const ja = isJapanese();
    $('dashTitle').textContent = ja ? 'ライブフィードバック' : 'Live feedback';
    $('dashSubtitle').textContent = ja ? 'ピッチ、変動幅、スペクトルをリアルタイムで追跡。精度と再現性を鍛える。' : 'TRACK PITCH, RANGE, AND SPECTRUM. BUILD CONTROL AND REPEATABILITY.';
    $('pitchLabel').textContent = ja ? 'ピッチ' : 'PITCH';
    $('rangeLabel').textContent = ja ? 'ピッチ可動域' : 'PITCH RANGE';
    $('rangeNote').textContent = ja ? '30秒間の可動域' : '30-second working range';
    $('brightLabel').textContent = ja ? 'スペクトル輝度' : 'SPECTRAL BRIGHTNESS';
    $('brightNote').textContent = ja ? '相対スペクトル指標' : 'relative spectrum metric';
    $('levelLabel').textContent = ja ? '相対音量' : 'RELATIVE LEVEL';
    $('levelNote').textContent = ja ? '未校正' : 'uncalibrated';
    $('confLabel').textContent = ja ? '検出信頼度' : 'PITCH CONFIDENCE';
    $('confNote').textContent = ja ? '周期性' : 'periodicity';
    $('stabLabel').textContent = ja ? 'ピッチ安定度' : 'PITCH STABILITY';
    $('stabNote').textContent = ja ? '30秒・標準偏差' : '30s standard deviation';
    $('chartTitle').textContent = ja ? 'ライブピッチ（過去30秒）' : 'Live pitch · last 30 seconds';
    $('fryLabel').textContent = ja ? 'ボーカルフライ指標' : 'VOCAL FRY ACTIVITY';
    $('weightLabel').textContent = ja ? 'ボーカルウェイト指標' : 'VOCAL WEIGHT';
    $('nasalLabel').textContent = ja ? '鼻腔共鳴プロキシ' : 'NASAL RESONANCE PROXY';
    $('fryLow').textContent = $('nasalLow').textContent = ja ? '低' : 'LOW';
    $('fryHigh').textContent = $('nasalHigh').textContent = ja ? '高' : 'HIGH';
    $('weightLow').textContent = ja ? '軽い' : 'LIGHTER';
    $('weightHigh').textContent = ja ? '重い' : 'HEAVIER';
    const drill = DRILLS[this.drillIndex];
    $('drillTitle').textContent = `${ja ? 'トレーニングドリル' : 'TRAINING DRILL'} // ${String(this.drillIndex + 1).padStart(2, '0')} · ${ja ? drill.jaName : drill.name}`;
    $('drillPrompt').textContent = ja ? drill.jaPrompt : drill.prompt;
    $('drillInstruction').textContent = ja ? drill.jaInstruction : drill.instruction;
    $('nextDrill').textContent = ja ? '次のドリル  >' : 'NEXT DRILL  >';
    this.render();
  }

  pitchNote() {
    const m = this.metrics;
    if (!m || m.pitch <= 0) return isJapanese() ? '入力待機中' : 'AWAITING INPUT';
    if (isJapanese()) return 'リアルタイム追跡中';
    return m.pitch < 130 ? 'MALE-ASSOCIATED BAND' : m.pitch < 170 ? 'OVERLAP BAND' : 'FEMALE-ASSOCIATED BAND';
  }

  variationText() {
    if (this.history.length < 3) return '-';
    let min = Infinity, max = -Infinity;
    for (const h of this.history) { const s = semitones(h.pitch); if (s < min) min = s; if (s > max) max = s; }
    return `${(max - min).toFixed(1)} st`;
  }

  stabilityText() {
    if (this.history.length < 3) return '-';
    return `±${Math.round(stdDev(this.history.map((h) => cents(h.pitch))))} cents`;
  }

  render() {
    const m = this.metrics;
    const voiced = m !== null && m.pitch > 0;
    $('pitchValue').textContent = voiced ? `${Math.round(m.pitch)} Hz` : '-';
    $('pitchNote').textContent = this.pitchNote();
    $('rangeValue').textContent = this.variationText();
    $('brightValue').textContent = voiced ? `${Math.round(m.brightness * 100)}%` : '-';
    $('levelValue').textContent = voiced ? `${m.loudnessDb.toFixed(1)} dBFS` : '-';
    $('confValue').textContent = voiced ? `${Math.round(m.clarity * 100)}%` : '-';
    $('stabValue').textContent = this.stabilityText();
    $('f1Value').textContent = m && m.f1 > 0 ? `${Math.round(m.f1)} Hz` : '-';
    $('f2Value').textContent = m && m.f2 > 0 ? `${Math.round(m.f2)} Hz` : '-';
    $('f3Value').textContent = m && m.f3 > 0 ? `${Math.round(m.f3)} Hz` : '-';
    $('f1Note').textContent = `confidence ${Math.round((m?.formantConfidence ?? 0) * 100)}%`;
    setTracker($('fryValue'), $('fryBar'), this.smoothedFry);
    setTracker($('weightValue'), $('weightBar'), this.smoothedWeight);
    setTracker($('nasalValue'), $('nasalBar'), this.smoothedNasality);
    this.drawChart();
  }

  drawChart() {
    const [ctx, width, height] = prepareCanvas(this.canvas);
    const ja = isJapanese();
    const plot = { left: 40, right: width - 8, top: 6, bottom: height - 20 };
    const plotHeight = plot.bottom - plot.top;
    const y = (hz) => plot.bottom - clamp(((hz - 80) / 250) * plotHeight, 0, plotHeight);
    drawPitchBands(ctx, plot, y, { bandLabels: [ja ? '女性関連 170+' : 'FEMALE-ASSOCIATED 170+', ja ? '重複域 130–170' : 'OVERLAP 130–170', ja ? '男性関連 <130' : 'MALE-ASSOCIATED <130'] });
    const now = performance.now();
    this.trim(now);
    if (this.history.length > 1) {
      const points = [];
      for (let i = 0; i < this.history.length; i++) {
        const s = this.history[i];
        if (i > 0 && s.time - this.history[i - 1].time > 600) points.push(null);
        const age = (now - s.time) / 1000;
        points.push({ x: plot.right - (age / 30) * (plot.right - plot.left), y: y(s.pitch) });
      }
      drawContour(ctx, points, '#ff2a3e', 3);
      ctx.fillStyle = '#aaa4b8';
      ctx.font = `10px ${FONT}`;
      ctx.textBaseline = 'bottom';
      ctx.textAlign = 'left'; ctx.fillText(ja ? '30秒前' : '30s ago', plot.left, height - 4);
      ctx.textAlign = 'right'; ctx.fillText(ja ? '現在' : 'now', plot.right, height - 4);
      ctx.textAlign = 'left';
    }
  }
}
