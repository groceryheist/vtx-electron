// Port of ReferencePanel + ReferenceGraph + ReferenceQualityPanel.

import { L, isJapanese } from '../shared/i18n.js';
import { clamp } from '../shared/stats.js';
import { sliceWave } from '../shared/wav.js';
import { prepareCanvas, drawPitchBands, drawContour } from './charts.js';
import { setTracker } from './dashboard.js';

const $ = (id) => document.getElementById(id);
const GRAPH_LEFT = 45, GRAPH_RIGHT_PAD = 15;

export class ReferencePanel {
  /** @param {{ engine: import('./audio.js').AudioEngine, onBeforePlayback: () => void }} deps */
  constructor({ engine, onBeforePlayback }) {
    this.engine = engine;
    this.onBeforePlayback = onBeforePlayback;
    this.selectedFile = null; // { path, name }
    this.replayAudio = null;
    this.playbackDuration = 0;
    this.selectionStart = 0;
    this.selectionEnd = 1;
    this.loopEnabled = false;
    this.pitches = [];
    this.playbackProgress = -1;
    this.playing = false;
    this.selecting = false;
    this.dragStart = 0;
    this.canvas = $('refGraph');
    this.quality = { fry: 0, weight: 0.5, nasality: 0 };

    $('refAnalyze').addEventListener('click', () => this.analyze());
    $('refReplay').addEventListener('click', () => this.toggleReplay());
    $('refLoop').addEventListener('click', () => { this.loopEnabled = !this.loopEnabled; this.applyLanguage(); });
    $('refBrowse').addEventListener('click', () => this.selectLocalFile());
    $('refUrl').addEventListener('input', () => { if ($('refUrl').value.trim() && this.selectedFile) { this.selectedFile = null; this.applyLanguage(); } });
    this.canvas.addEventListener('pointerdown', (e) => this.pointerDown(e));
    this.canvas.addEventListener('pointermove', (e) => this.pointerMove(e));
    this.canvas.addEventListener('pointerup', (e) => this.pointerUp(e));
    this.canvas.addEventListener('pointercancel', (e) => this.pointerUp(e));
    this.applyLanguage();
  }

  applyLanguage() {
    $('refHeading').textContent = L('YouTube or local-file reference analysis', 'YouTube・ローカルファイル解析', 'YouTube 或本地文件分析', 'Аналіз YouTube або локального файлу', 'Анализ YouTube или локального файла', 'YouTube 또는 로컬 파일 분석', 'Análisis de YouTube o archivo local');
    $('refIntro').textContent = L('Analyze a segment separately with the same metrics as live training. Drag across the graph to select a range for replay or looping.', '指定区間をライブ側と同じ指標で独立解析します。グラフをドラッグして再生・ループ範囲を選択できます。', '使用与实时训练相同的指标单独分析片段。拖动图表可选择回放或循环范围。', 'Аналізуйте фрагмент окремо з тими самими метриками. Перетягніть на графіку, щоб вибрати діапазон відтворення або циклу.', 'Анализируйте фрагмент отдельно с теми же метриками. Перетащите по графику, чтобы выбрать диапазон воспроизведения или цикла.', '실시간 훈련과 같은 지표로 구간을 별도 분석합니다. 그래프를 드래그해 재생 또는 반복 범위를 선택하세요.', 'Analice un segmento por separado con las mismas métricas. Arrastre sobre la gráfica para seleccionar un rango de reproducción o bucle.');
    $('refStartLabel').textContent = L('Start  MM:SS', '開始  分:秒', '开始  分:秒', 'Початок  ХВ:С', 'Начало  ММ:СС', '시작  분:초', 'Inicio  MM:SS');
    $('refEndLabel').textContent = L('End  MM:SS', '終了  分:秒', '结束  分:秒', 'Кінець  ХВ:С', 'Конец  ММ:СС', '종료  분:초', 'Fin  MM:SS');
    $('refPermissionLabel').textContent = L('I have permission or the right to analyze this material', 'この素材を分析する許可・権利があります', '我拥有分析此素材的许可或权利', 'Я маю дозвіл або право аналізувати цей матеріал', 'У меня есть разрешение или право анализировать этот материал', '이 자료를 분석할 권한이 있습니다', 'Tengo permiso o derecho para analizar este material');
    $('refBrowse').textContent = L('Choose MP3 or MP4 file', 'MP3 / MP4ファイルを選択', '选择 MP3 或 MP4 文件', 'Вибрати MP3 або MP4', 'Выбрать MP3 или MP4', 'MP3 또는 MP4 선택', 'Elegir archivo MP3 o MP4');
    $('refFileLabel').textContent = this.selectedFile === null ? L('No local file selected · enter a YouTube URL above or choose a file', 'ローカルファイル未選択', '未选择本地文件', 'Локальний файл не вибрано', 'Локальный файл не выбран', '선택된 로컬 파일 없음', 'Ningún archivo local seleccionado') : `LOCAL FILE // ${this.selectedFile.name}`;
    $('refAnalyze').textContent = L('Analyze reference', 'リファレンスを解析', '分析参考音频', 'Аналізувати зразок', 'Анализировать эталон', '참조 분석', 'Analizar referencia');
    $('refReplay').textContent = this.playing ? L('Stop replay', '再生停止', '停止回放', 'Зупинити', 'Остановить', '재생 중지', 'Detener') : L('Replay with cursor', 'カーソル同期再生', '随光标回放', 'Відтворити з курсором', 'Воспроизвести с курсором', '커서와 함께 재생', 'Reproducir con cursor');
    $('refLoop').textContent = this.loopEnabled ? L('Loop selection · ON', '選択ループ · ON', '循环选区 · ON', 'Цикл · ON', 'Цикл · ON', '선택 반복 · ON', 'Bucle · ON') : L('Loop selection · OFF', '選択ループ · OFF', '循环选区 · OFF', 'Цикл · OFF', 'Цикл · OFF', '선택 반복 · OFF', 'Bucle · OFF');
    $('refLoop').classList.toggle('active', this.loopEnabled);
    const ja = isJapanese();
    $('refGraphTitle').textContent = ja ? 'リファレンス・ピッチ軌跡' : 'REFERENCE PITCH CONTOUR';
    $('refFryLabel').textContent = ja ? 'リファレンス・フライ' : 'REFERENCE FRY';
    $('refWeightLabel').textContent = ja ? 'リファレンス・ウェイト' : 'REFERENCE WEIGHT';
    $('refNasalLabel').textContent = ja ? '鼻腔共鳴プロキシ' : 'NASAL RESONANCE PROXY';
    $('refFryLow').textContent = $('refNasalLow').textContent = ja ? '低' : 'LOW';
    $('refFryHigh').textContent = $('refNasalHigh').textContent = ja ? '高' : 'HIGH';
    $('refWeightLow').textContent = ja ? '軽い' : 'LIGHTER';
    $('refWeightHigh').textContent = ja ? '重い' : 'HEAVIER';
    this.render();
  }

  async selectLocalFile() {
    const file = await window.vtx.chooseMediaFile();
    if (!file) return;
    this.selectedFile = file;
    $('refUrl').value = '';
    this.applyLanguage();
  }

  // ---- playback -----------------------------------------------------------
  async toggleReplay() {
    if (this.playing) { this.stopReplay(false); return; }
    if (!this.replayAudio || this.replayAudio.length === 0) return;
    this.stopReplay(false);
    this.onBeforePlayback?.();
    const audio = this.selectionEnd - this.selectionStart < 0.999 ? sliceWave(this.replayAudio, this.selectionStart, this.selectionEnd) : this.replayAudio;
    this.playing = true;
    this.applyLanguage();
    try {
      await this.engine.play(audio, {
        onProgress: (elapsed, duration) => {
          const progress = duration > 0 ? clamp(elapsed / duration, 0, 1) : 1;
          this.setPlaybackProgress(this.selectionStart + progress * (this.selectionEnd - this.selectionStart));
        },
        onEnded: () => {
          if (!this.playing) return;
          if (this.loopEnabled) { this.playing = false; this.toggleReplay(); } else this.stopReplay(true);
        },
      });
    } catch (error) {
      this.playing = false;
      $('refResult').textContent = `${isJapanese() ? '再生失敗: ' : 'PLAYBACK FAILED: '}${error.message}`;
      this.applyLanguage();
    }
  }

  stopReplay(leaveCursorAtEnd) {
    const wasPlaying = this.playing;
    this.playing = false;
    if (wasPlaying) this.engine.stopPlayback();
    this.setPlaybackProgress(leaveCursorAtEnd ? this.selectionEnd : -1);
    this.applyLanguage();
  }

  setPlaybackProgress(value) { this.playbackProgress = value; this.render(); }

  // ---- selection ----------------------------------------------------------
  xToProgress(clientX) {
    const rect = this.canvas.getBoundingClientRect();
    return clamp((clientX - rect.left - GRAPH_LEFT) / Math.max(1, rect.width - GRAPH_LEFT - GRAPH_RIGHT_PAD), 0, 1);
  }
  pointerDown(e) { this.canvas.setPointerCapture(e.pointerId); this.selecting = true; this.dragStart = this.selectionStart = this.selectionEnd = this.xToProgress(e.clientX); this.render(); }
  pointerMove(e) { if (!this.selecting) return; this.selectionEnd = this.xToProgress(e.clientX); this.render(); }
  pointerUp(e) {
    if (!this.selecting) return;
    this.selecting = false;
    this.selectionEnd = this.xToProgress(e.clientX);
    let start = Math.min(this.dragStart, this.selectionEnd), end = Math.max(this.dragStart, this.selectionEnd);
    if (end - start < 0.01) { start = 0; end = 1; }
    this.selectionStart = start; this.selectionEnd = end;
    $('refLoop').disabled = !(end - start >= 0.01) || !this.replayAudio;
    this.render();
  }

  // ---- analysis -----------------------------------------------------------
  async analyze() {
    this.stopReplay(false);
    $('refReplay').disabled = true;
    const ja = isJapanese();
    if (!$('refPermission').checked) { await window.vtx.messageBox({ message: ja ? '権利・許可の確認が必要です。' : 'Confirm that you may analyze this material.' }); return; }
    const url = $('refUrl').value.trim();
    const hasLocalFile = this.selectedFile !== null;
    if (!hasLocalFile && !isYouTubeUrl(url)) { await window.vtx.messageBox({ message: ja ? 'YouTube URLまたはMP3 / MP4ファイルを選択してください。' : 'Enter a valid YouTube URL or choose an MP3/MP4 file.' }); return; }
    const num = (id) => Math.max(0, Math.trunc(Number($(id).value) || 0));
    const startTotal = num('refStartMin') * 60 + Math.min(59, num('refStartSec'));
    const endTotal = num('refEndMin') * 60 + Math.min(59, num('refEndSec'));
    if (endTotal <= startTotal || endTotal - startTotal > 120) { await window.vtx.messageBox({ message: ja ? '終了は開始より後、区間は2分以内にしてください。' : 'End must follow start; segments are limited to two minutes.' }); return; }
    $('refAnalyze').disabled = true;
    $('refResult').textContent = ja ? '取得・解析中...' : 'ACQUIRING AND ANALYZING...';
    try {
      const { summary: m, wav, duration } = await window.vtx.analyzeReference({ url: hasLocalFile ? '' : url, filePath: hasLocalFile ? this.selectedFile.path : '', start: startTotal, end: endTotal });
      this.replayAudio = wav instanceof Uint8Array ? wav : new Uint8Array(wav);
      this.playbackDuration = duration;
      this.pitches = m.pitchSeries;
      this.quality = { fry: m.meanFry, weight: m.meanWeight, nasality: m.meanNasality };
      $('refReplay').disabled = false;
      this.selectionStart = 0; this.selectionEnd = 1; this.loopEnabled = false; $('refLoop').disabled = true;
      $('refResult').textContent = ja
        ? `リファレンス指標 // ライブ側と同じ測定方式\n平均ピッチ ${Math.round(m.meanPitch)} Hz  |  可動域 ${m.pitchSpan.toFixed(1)} st  |  輝度 ${Math.round(m.meanBrightness * 100)}%\n相対音量 ${m.meanLevel.toFixed(1)} dBFS  |  信頼度 ${Math.round(m.meanConfidence * 100)}%  |  安定度 ±${Math.round(m.stabilityCents)} cents\nリファレンスのデータはライブセッションから完全に分離されています。`
        : `REFERENCE METRICS // SAME ANALYSIS AS LIVE\nMean pitch ${Math.round(m.meanPitch)} Hz  |  Range ${m.pitchSpan.toFixed(1)} st  |  Brightness ${Math.round(m.meanBrightness * 100)}%\nRelative level ${m.meanLevel.toFixed(1)} dBFS  |  Confidence ${Math.round(m.meanConfidence * 100)}%  |  Stability ±${Math.round(m.stabilityCents)} cents\nReference data remains completely separate from the live session.`;
      this.applyLanguage();
    } catch (error) {
      $('refResult').textContent = (ja ? '解析失敗: ' : 'ANALYSIS FAILED: ') + (error?.message ?? String(error)).replace(/^Error invoking remote method '[^']+': Error: /, '');
    } finally {
      $('refAnalyze').disabled = false;
    }
  }

  // ---- drawing ------------------------------------------------------------
  render() {
    setTracker($('refFryValue'), $('refFryBar'), this.quality.fry);
    setTracker($('refWeightValue'), $('refWeightBar'), this.quality.weight);
    setTracker($('refNasalValue'), $('refNasalBar'), this.quality.nasality);
    const [ctx, width, height] = prepareCanvas(this.canvas);
    const plot = { left: GRAPH_LEFT, right: width - GRAPH_RIGHT_PAD, top: 6, bottom: height - 10 };
    const plotHeight = plot.bottom - plot.top;
    const y = (hz) => plot.bottom - clamp(((hz - 80) / 250) * plotHeight, 0, plotHeight);
    drawPitchBands(ctx, plot, y, { gridColor: '#413c4e' });
    const plotWidth = plot.right - plot.left;
    if (this.selectionEnd - this.selectionStart < 0.999) {
      const x1 = plot.left + Math.min(this.selectionStart, this.selectionEnd) * plotWidth;
      const x2 = plot.left + Math.max(this.selectionStart, this.selectionEnd) * plotWidth;
      ctx.fillStyle = 'rgba(255,48,68,0.165)';
      ctx.fillRect(x1, plot.top, x2 - x1, plotHeight);
    }
    if (this.pitches.length > 1) {
      const points = this.pitches.map((p, i) => (p <= 0 ? null : { x: plot.left + (i * plotWidth) / (this.pitches.length - 1), y: y(p) }));
      drawContour(ctx, points, '#ff2a3e', 3);
    }
    if (this.playbackProgress >= 0) {
      const x = plot.left + this.playbackProgress * plotWidth;
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, plot.top); ctx.lineTo(x, plot.bottom); ctx.stroke();
      ctx.fillStyle = '#ff3044';
      ctx.beginPath(); ctx.arc(x, plot.top, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
}

export function isYouTubeUrl(text) {
  try {
    const url = new URL(text);
    return /(^|\.)youtube\.com$|(^|\.)youtu\.be$/i.test(url.hostname);
  } catch { return false; }
}
