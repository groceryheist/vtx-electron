// Port of LanguageMetricsPanel: per-language proxies over the rolling 30 s window.

import { L, isJapanese } from '../shared/i18n.js';
import { LANGUAGE_NAMES, T, languageHeading, languageSummary, languageExplanation, languageContent, genderContent } from '../shared/content.js';
import { clamp, mean, stdDev, semitones } from '../shared/stats.js';
import { prepareCanvas, drawPitchBands, drawContour } from './charts.js';

const $ = (id) => document.getElementById(id);

export class LanguagePanel {
  constructor() {
    this.samples = []; // { time, pitch, level, confidence }
    this.brightness = 0; this.weight = 0.5; this.fry = 0; this.nasality = 0;
    this.selectedLanguage = 0;
    this.canvas = $('langChart');
    const selectors = $('langSelectors');
    LANGUAGE_NAMES.forEach((name, i) => {
      const button = document.createElement('button');
      button.className = 'selector';
      button.textContent = name;
      button.addEventListener('click', () => { this.selectedLanguage = i; this.rebuild(); });
      selectors.appendChild(button);
    });
    this.rebuild();
  }

  push(metrics) {
    const now = performance.now();
    if (metrics.pitch > 0) {
      this.samples.push({ time: now, pitch: metrics.pitch, level: metrics.loudnessDb, confidence: metrics.clarity });
      this.brightness = this.brightness * 0.85 + metrics.brightness * 0.15;
      this.weight = this.weight * 0.85 + metrics.vocalWeight * 0.15;
      this.fry = this.fry * 0.85 + metrics.fryActivity * 0.15;
      this.nasality = this.nasality * 0.85 + metrics.nasalResonance * 0.15;
    }
    this.trim(now);
  }

  trim(now) { while (this.samples.length > 0 && now - this.samples[0].time > 30000) this.samples.shift(); }

  applyLanguage() { this.rebuild(); }

  /** Rebuild the static text for the current UI + speech language, then render live values. */
  rebuild() {
    const ja = isJapanese();
    $('langHeading').textContent = L('LANGUAGE-SPECIFIC VOCAL METRICS', '言語別ボーカルメトリクス', '语言特定语音指标', 'МОВНІ ГОЛОСОВІ МЕТРИКИ', 'ЯЗЫКОВЫЕ ГОЛОСОВЫЕ МЕТРИКИ', '언어별 음성 지표', 'MÉTRICAS VOCALES POR IDIOMA');
    $('langSubtitle').textContent = L('SELECT THE SPEECH LANGUAGE · EXPLANATIONS FOLLOW THE CURRENT UI LANGUAGE', '分析対象の言語を選択。説明文は現在のUI言語で表示されます。', '选择训练语言 · 说明文字跟随当前界面语言', 'ОБЕРІТЬ МОВУ МОВЛЕННЯ · ПОЯСНЕННЯ ВІДПОВІДАЮТЬ МОВІ ІНТЕРФЕЙСУ', 'ВЫБЕРИТЕ ЯЗЫК РЕЧИ · ПОЯСНЕНИЯ СЛЕДУЮТ ЯЗЫКУ ИНТЕРФЕЙСА', '음성 언어 선택 · 설명은 현재 UI 언어를 따릅니다', 'SELECCIONE EL IDIOMA · LAS EXPLICACIONES SIGUEN EL IDIOMA DE LA INTERFAZ');
    document.querySelectorAll('#langSelectors .selector').forEach((b, i) => b.classList.toggle('active', i === this.selectedLanguage));
    const lang = this.selectedLanguage;
    $('langCardHeading').textContent = languageHeading(lang);
    $('langCardSummary').textContent = languageSummary(lang);
    $('langGraphTitle').textContent = ja ? 'ライブピッチ // 過去30秒' : 'LIVE PITCH // LAST 30 SECONDS';
    $('lmMeanLabel').textContent = ja ? '30秒平均F0' : '30S MEAN F0';
    $('lmSpanLabel').textContent = ja ? 'ピッチ幅' : 'PITCH SPAN';
    $('lmStabLabel').textContent = ja ? 'ピッチ安定度' : 'PITCH STABILITY';
    $('lmBrightLabel').textContent = ja ? 'スペクトル輝度' : 'BRIGHTNESS';
    $('lmWeightLabel').textContent = ja ? 'ボーカルウェイト' : 'VOCAL WEIGHT';
    $('lmFryLabel').textContent = ja ? 'フライ指標' : 'FRY ACTIVITY';
    $('lmNasalLabel').textContent = ja ? '鼻腔共鳴プロキシ' : 'NASAL RESONANCE PROXY';
    $('langIntegratedTitle').textContent = ja ? '統合された言語指標' : 'INTEGRATED LANGUAGE INDICATORS';
    $('langHowTitle').textContent = ja ? '計算方法' : 'HOW THESE CONNECT';
    $('langExplanation').textContent = languageExplanation(lang);
    $('langInfoTitle').textContent = ja ? '言語固有メトリクス // 詳細リファレンス' : 'LANGUAGE-SPECIFIC METRICS // INFORMATION REFERENCE';
    const info = $('langInfoList');
    info.replaceChildren(...languageContent(lang).map((item, i) => listItem(String(i + 1).padStart(2, '0'), item.title, item.body)));
    $('langStatusTitle').textContent = ja ? '実装ステータス' : 'IMPLEMENTATION STATUS';
    $('langStatusBody').textContent = ja ? 'ライブ音響プロキシは現在動作中。正確な単語・音節・モーラ位置の採点には、今後の音声認識と強制アラインメントが必要です。' : 'Live acoustic proxies are active now. Exact word, syllable, and mora-position scoring requires a future speech-recognition and forced-alignment layer.';
    $('langGenderTitle').textContent = ja ? 'ジェンダー関連の音声パターン // 社会音声学的傾向' : 'GENDER-ASSOCIATED VOCAL PATTERNS // SOCIOPHONETIC TENDENCIES';
    $('langGenderNote').textContent = ja ? '規則や判定基準ではありません。年齢、地域、方言、場面、個人のアイデンティティによる重なりが大きくあります。' : 'These are not rules or classification criteria. Age, region, dialect, context, and individual identity produce substantial overlap.';
    $('langGenderList').replaceChildren(...genderContent(lang).map((item) => listItem(item.tag, item.title, item.body)));
    // Integrated boxes are rebuilt on each render because labels depend on language.
    this.render();
  }

  currentSummary() {
    if (this.samples.length < 3) return { mean: 0, span: 0, stability: 0, localMotion: 0, levelVariation: 0, confidence: 0 };
    const p = this.samples.map((s) => s.pitch);
    const semis = p.map(semitones);
    const centValues = semis.map((v) => v * 100);
    const motions = [];
    for (let i = 1; i < semis.length; i++) motions.push(Math.abs(semis[i] - semis[i - 1]));
    return {
      mean: mean(p),
      span: Math.max(...semis) - Math.min(...semis),
      stability: stdDev(centValues),
      localMotion: mean(motions),
      levelVariation: stdDev(this.samples.map((s) => s.level)),
      confidence: mean(this.samples.map((s) => s.confidence)),
    };
  }

  integrated(language, live) {
    const ja = isJapanese();
    const rangeControl = clamp(1 - live.stability / 650, 0, 1);
    if (language >= 3) {
      const stressProxy = clamp(live.localMotion / (language === 5 ? 1.4 : 1.8), 0, 1) * 0.45 + clamp(live.levelVariation / 7, 0, 1) * 0.3 + clamp(live.span / 10, 0, 1) * 0.25;
      const phrase = clamp(live.span / 9, 0, 1) * 0.55 + clamp(live.localMotion / 1.7, 0, 1) * 0.45;
      const source = rangeControl * 0.3 + (1 - this.fry) * 0.3 + this.brightness * 0.2 + live.confidence * 0.2;
      const first = language === 5 ? 'AP CONTOUR CONTROL' : 'STRESS CONTRAST';
      const second = language === 6 ? 'FINAL-CONTOUR RANGE' : language === 5 ? 'BOUNDARY MOBILITY' : 'INTONATION MOBILITY';
      return [[first, stressProxy, 'F0 + level + span'], [second, phrase, 'local motion + span'], ['SOURCE CONSISTENCY', source, 'stability + source']];
    }
    if (language === 2) {
      const contour = clamp(live.localMotion / 1.5, 0, 1) * 0.65 + live.confidence * 0.35;
      const source = this.brightness * 0.35 + (1 - this.fry) * 0.35 + (1 - Math.abs(this.weight - 0.45) * 2) * 0.3;
      return [[T('TONE CONTOUR CONTROL', '声調輪郭制御', '声调曲线控制'), contour, T('F0 direction + confidence', 'F0方向 + 信頼度', 'F0方向 + 置信度')], [T('TONE RANGE USE', '声調音域利用', '声调音域运用'), clamp(live.span / 10, 0, 1), T('30s pitch span', '30秒ピッチ幅', '30秒音高跨度')], [T('SOURCE CONSISTENCY', '音源一貫性', '声源一致性'), source, T('brightness + weight + fry', '輝度 + ウェイト + フライ', '亮度 + 声重 + 嘎裂')]];
    }
    if (language === 1) {
      const contour = clamp(live.localMotion / 1.3, 0, 1);
      const accentControl = contour * 0.55 + rangeControl * 0.3 + live.confidence * 0.15;
      const source = this.brightness * 0.35 + (1 - this.fry) * 0.35 + (1 - Math.abs(this.weight - 0.45) * 2) * 0.3;
      return [[ja ? '高低コントロール' : 'HIGH/LOW CONTROL', accentControl, ja ? '局所F0 + 安定度' : 'local F0 + stability'], [ja ? '輪郭可動性' : 'CONTOUR MOBILITY', clamp(live.span / 8, 0, 1), ja ? '30秒ピッチ幅' : '30s pitch span'], [ja ? '音源一貫性' : 'SOURCE CONSISTENCY', source, ja ? '輝度 + ウェイト + フライ' : 'brightness + weight + fry']];
    }
    const prominence = clamp(live.localMotion / 1.8, 0, 1) * 0.45 + clamp(live.levelVariation / 7, 0, 1) * 0.35 + clamp(live.span / 10, 0, 1) * 0.2;
    const intonation = clamp(live.span / 9, 0, 1) * 0.55 + clamp(live.localMotion / 1.7, 0, 1) * 0.45;
    const transfer = rangeControl * 0.35 + (1 - this.fry) * 0.3 + this.brightness * 0.2 + live.confidence * 0.15;
    return [[ja ? '卓立度ダイナミクス' : 'PROMINENCE DYNAMICS', prominence, ja ? 'F0 + 音量 + 幅' : 'F0 + level + span'], [ja ? 'イントネーション可動性' : 'INTONATION MOBILITY', intonation, ja ? '局所変化 + 幅' : 'local motion + span'], [ja ? '転移一貫性' : 'TRANSFER CONSISTENCY', transfer, ja ? '安定度 + 音源品質' : 'stability + source quality']];
  }

  render() {
    const live = this.currentSummary();
    $('lmMean').textContent = live.mean > 0 ? `${Math.round(live.mean)} Hz` : '-';
    $('lmSpan').textContent = live.span > 0 ? `${live.span.toFixed(1)} st` : '-';
    $('lmStab').textContent = live.stability > 0 ? `±${Math.round(live.stability)} ct` : '-';
    $('lmBright').textContent = `${Math.round(this.brightness * 100)}%`;
    $('lmWeight').textContent = `${Math.round(this.weight * 100)}%`;
    $('lmFry').textContent = `${Math.round(this.fry * 100)}%`;
    $('lmNasal').textContent = `${Math.round(this.nasality * 100)}%`;
    const boxes = this.integrated(this.selectedLanguage, live);
    const container = $('langIntegrated');
    if (container.children.length !== boxes.length) {
      container.replaceChildren(...boxes.map(() => {
        const box = document.createElement('div'); box.className = 'integrated-box';
        box.innerHTML = '<div class="integrated-label"></div><div class="integrated-row"><span class="integrated-value"></span><span class="integrated-detail"></span></div>';
        return box;
      }));
    }
    boxes.forEach(([label, value, detail], i) => {
      const box = container.children[i];
      box.querySelector('.integrated-label').textContent = label;
      box.querySelector('.integrated-value').textContent = `${Math.round(clamp(value, 0, 1) * 100)}%`;
      box.querySelector('.integrated-detail').textContent = detail;
    });
    this.drawGraph();
  }

  drawGraph() {
    const [ctx, width, height] = prepareCanvas(this.canvas);
    const plot = { left: 36, right: width - 6, top: 6, bottom: height - 8 };
    const plotHeight = plot.bottom - plot.top;
    const y = (hz) => plot.bottom - clamp(((hz - 80) / 270) * plotHeight, 0, plotHeight);
    drawPitchBands(ctx, plot, y, { gridColor: '#312e31', labelX: 6 });
    const now = performance.now();
    this.trim(now);
    if (this.samples.length > 1) {
      const points = [];
      for (let i = 0; i < this.samples.length; i++) {
        const s = this.samples[i];
        if (i > 0 && s.time - this.samples[i - 1].time > 600) points.push(null);
        points.push({ x: plot.right - ((now - s.time) / 30000) * (plot.right - plot.left), y: y(s.pitch) });
      }
      drawContour(ctx, points, '#ff2a3e', 2.5);
    }
  }
}

function listItem(tag, title, body) {
  const li = document.createElement('li');
  const num = document.createElement('span'); num.className = 'num'; num.textContent = tag;
  const t = document.createElement('span'); t.className = 'title'; t.textContent = title;
  const b = document.createElement('span'); b.className = 'body'; b.textContent = body;
  li.append(num, t, b);
  return li;
}

