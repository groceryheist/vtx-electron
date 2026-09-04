// Port of MainForm: wires the audio engine, analyzer, and panels together.

import { analyze } from '../shared/voice-analyzer.js';
import { LANGUAGES, LANGUAGE_CODES, L, setUiLanguage, isJapanese } from '../shared/i18n.js';
import { SAFETY_QUOTE } from '../shared/content.js';
import { createWave, floatToPcm16 } from '../shared/wav.js';
import { summarizeFrames, clamp, pad2 } from '../shared/stats.js';
import { AudioEngine } from './audio.js';
import { Dashboard } from './dashboard.js';
import { Studio } from './studio.js';
import { ReferencePanel } from './reference-panel.js';
import { LanguagePanel } from './language-panel.js';
import { TerminologyPanel } from './terminology-panel.js';
import { SettingsPanel } from './settings-panel.js';

const $ = (id) => document.getElementById(id);
const MAX_RECORD_SAMPLES = 44100 * 120;
const LANGUAGE_KEY = 'vtx.language';

const engine = new AudioEngine();
const state = {
  listening: false,
  seconds: 0,
  sessionTimer: 0,
  sensitivity: 57,
  monitorWarningShown: false,
  recording: false,
  activeTake: -1,
  recordedChunks: [],
  recordedCount: 0,
  recordedMetrics: [],
  takes: [null, null],
  playingTake: -1,
  calibrating: false,
  calibrationUntil: 0,
  calibrationLevels: [],
  activeTab: 'practice',
  dirty: false,
};

// ---------------------------------------------------------------------------
// Panels
// ---------------------------------------------------------------------------
const dashboard = new Dashboard();
const studio = new Studio({ onRecord: toggleRecording, onReplay: replayRecording, onClear: clearRecording, onSave: saveRecording });
const reference = new ReferencePanel({ engine, onBeforePlayback: stopTakePlayback });
const languagePanel = new LanguagePanel();
const terminology = new TerminologyPanel();
const settings = new SettingsPanel({
  onMicrophoneChanged: (id) => { try { engine.selectInput(id); } catch (error) { report(error); } },
  onOutputChanged: (id) => engine.selectOutput(id).catch(report),
  onCalibrate: startInputCalibration,
  onDeleteHistory: deleteSessionHistory,
});

// ---------------------------------------------------------------------------
// Header controls
// ---------------------------------------------------------------------------
const languageSelect = $('language');
LANGUAGES.forEach((name, i) => { const o = document.createElement('option'); o.value = String(i); o.textContent = name; languageSelect.appendChild(o); });
try { languageSelect.value = localStorage.getItem(LANGUAGE_KEY) ?? '0'; } catch { languageSelect.value = '0'; }
languageSelect.addEventListener('change', () => { try { localStorage.setItem(LANGUAGE_KEY, languageSelect.value); } catch { /* ignore */ } applyLanguage(); });

const sensitivity = $('sensitivity');
sensitivity.addEventListener('input', () => { state.sensitivity = Number(sensitivity.value); $('sensitivityLabel').textContent = sensitivityText(); });
$('listenButton').addEventListener('click', () => toggleListening());
$('monitorButton').addEventListener('click', () => toggleMonitor());

for (const tab of document.querySelectorAll('.tab')) {
  tab.addEventListener('click', () => {
    state.activeTab = tab.dataset.tab;
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === tab));
    document.querySelectorAll('.page').forEach((p) => p.classList.toggle('active', p.id === `page-${state.activeTab}`));
    renderVisible(true);
  });
}

function sensitivityText() {
  const v = state.sensitivity;
  return L(`MIC SENSITIVITY  ${v}%`, `マイク感度  ${v}%`, `麦克风灵敏度  ${v}%`, `ЧУТЛИВІСТЬ  ${v}%`, `ЧУВСТВИТЕЛЬНОСТЬ  ${v}%`, `마이크 감도  ${v}%`, `SENSIBILIDAD  ${v}%`);
}

function applyLanguage() {
  setUiLanguage(Number(languageSelect.value));
  document.documentElement.lang = LANGUAGE_CODES[Number(languageSelect.value)];
  $('subtitle').textContent = L('VOCAL TRAINING EXERCISE // LOCAL ANALYSIS', 'VOCAL TRAINING EXERCISE // ローカル解析', 'VOCAL TRAINING EXERCISE // 本地分析', 'VOCAL TRAINING EXERCISE // ЛОКАЛЬНИЙ АНАЛІЗ', 'VOCAL TRAINING EXERCISE // ЛОКАЛЬНЫЙ АНАЛИЗ', 'VOCAL TRAINING EXERCISE // 로컬 분석', 'VOCAL TRAINING EXERCISE // ANÁLISIS LOCAL');
  $('sensitivityLabel').textContent = sensitivityText();
  $('monitorButton').textContent = engine.monitoring
    ? L('LIVE MONITOR  ON', 'ライブ再生  ON', '实时监听  ON', 'МОНІТОР  ON', 'МОНИТОР  ON', '모니터  ON', 'MONITOR  ON')
    : L('LIVE MONITOR  OFF', 'ライブ再生  OFF', '实时监听  OFF', 'МОНІТОР  OFF', 'МОНИТОР  OFF', '모니터  OFF', 'MONITOR  OFF');
  $('monitorButton').classList.toggle('active', engine.monitoring);
  const tabText = {
    practice: L('Training', 'トレーニング', '训练', 'Тренування', 'Тренировка', '훈련', 'Entrenamiento'),
    reference: L('Reference', 'リファレンス', '参考', 'Зразок', 'Эталон', '참조', 'Referencia'),
    language: L('Language metrics', '言語メトリクス', '语言指标', 'Мовні метрики', 'Языковые метрики', '언어 지표', 'Métricas lingüísticas'),
    appendix: L('Appendix', '用語集', '术语附录', 'Додаток', 'Приложение', '용어집', 'Apéndice'),
    settings: L('Settings', '設定', '设置', 'Налаштування', 'Настройки', '설정', 'Ajustes'),
  };
  document.querySelectorAll('.tab').forEach((t) => { t.textContent = tabText[t.dataset.tab]; });
  $('safety').textContent = SAFETY_QUOTE;
  $('listenButton').textContent = state.listening
    ? L('End session', 'セッション終了', '结束训练', 'Завершити', 'Завершить', '세션 종료', 'Finalizar')
    : L('Start session', 'セッション開始', '开始训练', 'Почати', 'Начать', '세션 시작', 'Iniciar');
  $('listenButton').classList.toggle('active', state.listening);
  dashboard.applyLanguage(); studio.applyLanguage(); reference.applyLanguage(); languagePanel.applyLanguage(); terminology.applyLanguage();
  setStatus();
}

function setStatus() {
  const clock = `${pad2(Math.trunc(state.seconds / 60))}:${pad2(state.seconds % 60)}`;
  const mon = engine.monitoring ? 'ON' : 'OFF';
  $('status').textContent = state.listening
    ? L(`Listening · ${clock} · live monitor ${mon}`, `聞き取り中 · ${clock} · ライブ再生 ${mon}`, `监听中 · ${clock} · 实时监听 ${mon}`, `Прослуховування · ${clock} · монітор ${mon}`, `Прослушивание · ${clock} · монитор ${mon}`, `수신 중 · ${clock} · 모니터 ${mon}`, `Escuchando · ${clock} · monitor ${mon}`)
    : L('Microphone is off · audio stays on this device', 'マイクはオフ · 音声は端末内だけで処理されます', '麦克风已关闭 · 音频仅在本机处理', 'Мікрофон вимкнено · звук обробляється лише на цьому пристрої', 'Микрофон выключен · звук обрабатывается только на этом устройстве', '마이크 꺼짐 · 오디오는 이 장치에서만 처리됩니다', 'Micrófono apagado · el audio se procesa solo en este dispositivo');
}

// ---------------------------------------------------------------------------
// Session / monitor
// ---------------------------------------------------------------------------
async function startSession() {
  await engine.start();
  state.listening = true;
  state.seconds = 0;
  clearInterval(state.sessionTimer);
  state.sessionTimer = setInterval(() => { state.seconds++; setStatus(); }, 1000);
}

function stopSession() {
  if (state.recording) finishRecording();
  engine.stop();
  state.listening = false;
  clearInterval(state.sessionTimer);
}

async function toggleListening() {
  try {
    if (!state.listening) await startSession();
    else stopSession();
    applyLanguage();
    settings.loadDevices();
  } catch (error) {
    state.listening = false;
    clearInterval(state.sessionTimer);
    engine.stop();
    applyLanguage();
    log(error);
    await window.vtx.messageBox({ type: 'error', message: `${isJapanese() ? 'マイクを使用できません' : 'Microphone unavailable'}\n${error.message}` });
  }
  return state.listening;
}

async function toggleMonitor() {
  try {
    if (engine.monitoring) engine.setMonitor(false);
    else {
      if (!state.monitorWarningShown) {
        const text = isJapanese() ? 'ハウリング防止のためヘッドホンを使用してください。ライブ再生を有効にしますか？' : 'Use headphones to prevent speaker feedback. Enable live monitoring?';
        const answer = await window.vtx.messageBox({ type: 'warning', message: text, buttons: ['Yes', 'No'], cancelId: 1 });
        if (answer !== 0) return;
        state.monitorWarningShown = true;
      }
      if (!state.listening) await startSession();
      engine.setMonitor(true);
    }
    applyLanguage();
  } catch (error) {
    engine.setMonitor(false);
    applyLanguage();
    log(error);
    await window.vtx.messageBox({ message: error.message });
  }
}

// ---------------------------------------------------------------------------
// Audio frames
// ---------------------------------------------------------------------------
engine.onSamples = (samples) => {
  if (state.recording) {
    const remaining = MAX_RECORD_SAMPLES - state.recordedCount;
    const take = Math.min(remaining, samples.length);
    if (take > 0) { state.recordedChunks.push(take === samples.length ? samples : samples.subarray(0, take)); state.recordedCount += take; }
    if (remaining <= samples.length) queueMicrotask(finishRecording);
  }
  const metrics = analyze(samples, state.sensitivity / 100);
  if (state.calibrating) {
    state.calibrationLevels.push(metrics.loudnessDb);
    if (performance.now() >= state.calibrationUntil) finishInputCalibration();
  }
  if (state.recording) state.recordedMetrics.push(metrics);
  dashboard.push(metrics);
  languagePanel.push(metrics);
  state.dirty = true;
};

function renderVisible(force = false) {
  if (!force && !state.dirty && !state.listening) return;
  state.dirty = false;
  if (state.activeTab === 'practice') { dashboard.render(); if (force) studio.renderAll(); }
  else if (state.activeTab === 'language') languagePanel.render();
  else if (force && state.activeTab === 'reference') reference.render();
}
(function loop() { renderVisible(); requestAnimationFrame(loop); })();
window.addEventListener('resize', () => renderVisible(true));

// ---------------------------------------------------------------------------
// Recording
// ---------------------------------------------------------------------------
async function toggleRecording(takeIndex) {
  if (state.recording) { const wasActive = state.activeTake; finishRecording(); if (wasActive === takeIndex) return; }
  stopTakePlayback();
  if (!state.listening) await toggleListening();
  if (!state.listening) return;
  state.recordedChunks = []; state.recordedCount = 0; state.recordedMetrics = [];
  state.activeTake = takeIndex;
  state.takes[takeIndex] = null;
  studio.setTake(takeIndex, null);
  state.recording = true;
  studio.setRecording(takeIndex);
}

function finishRecording() {
  if (!state.recording) return;
  state.recording = false;
  const pcmFloat = new Float32Array(state.recordedCount);
  let offset = 0;
  for (const chunk of state.recordedChunks) { pcmFloat.set(chunk, offset); offset += chunk.length; }
  const frames = state.recordedMetrics;
  state.recordedChunks = []; state.recordedCount = 0; state.recordedMetrics = [];
  if (state.activeTake >= 0 && pcmFloat.length > 0) {
    const take = { wav: createWave(floatToPcm16(pcmFloat)), frames, duration: pcmFloat.length / 44100 };
    state.takes[state.activeTake] = take;
    studio.setTake(state.activeTake, take);
    if (settings.keepHistory) saveSessionSummary(state.activeTake, take);
  }
  state.activeTake = -1;
  studio.stopRecording();
}

async function replayRecording(takeIndex) {
  if (state.recording) finishRecording();
  const take = state.takes[takeIndex];
  if (!take) return;
  if (state.listening) { stopSession(); applyLanguage(); }
  stopTakePlayback();
  reference.stopReplay(false);
  state.playingTake = takeIndex;
  try {
    await engine.play(take.wav, {
      onProgress: (elapsed, duration) => { if (state.playingTake === takeIndex) studio.setPlaybackProgress(takeIndex, clamp(elapsed / duration, 0, 1)); },
      onEnded: () => { if (state.playingTake === takeIndex) stopTakePlayback(); },
    });
  } catch (error) { stopTakePlayback(); report(error); }
}

function stopTakePlayback() {
  if (state.playingTake < 0) return;
  const index = state.playingTake;
  state.playingTake = -1;
  engine.stopPlayback();
  studio.setPlaybackProgress(index, -1);
}

function clearRecording(takeIndex) {
  if (state.playingTake === takeIndex) stopTakePlayback();
  state.takes[takeIndex] = null;
  studio.setTake(takeIndex, null);
}

async function saveRecording(takeIndex) {
  const take = state.takes[takeIndex];
  if (!take) return;
  const d = new Date();
  const stamp = `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`;
  try { await window.vtx.saveWav(take.wav, `VTX-Take-${String.fromCharCode(65 + takeIndex)}-${stamp}.wav`); } catch (error) { report(error); }
}

// ---------------------------------------------------------------------------
// Calibration
// ---------------------------------------------------------------------------
async function startInputCalibration() {
  if (!state.listening) await toggleListening();
  if (!state.listening) return;
  state.calibrationLevels = [];
  state.calibrating = true;
  state.calibrationUntil = performance.now() + 3000;
  settings.setCalibrationStatus('CALIBRATING · STAY SILENT', true);
}

function finishInputCalibration() {
  if (!state.calibrating) return;
  state.calibrating = false;
  const levels = state.calibrationLevels.filter(Number.isFinite).sort((a, b) => a - b);
  if (levels.length === 0) { settings.setCalibrationStatus('CALIBRATION FAILED · NO INPUT', false); return; }
  const noise = levels[Math.trunc((levels.length - 1) * 0.8)];
  const targetGate = noise + 8;
  const value = Math.round(clamp((-46 - targetGate) / 14, 0, 1) * 100);
  sensitivity.value = String(value);
  state.sensitivity = value;
  $('sensitivityLabel').textContent = sensitivityText();
  settings.setCalibrationStatus(`NOISE FLOOR ${noise.toFixed(1)} dBFS · SENSITIVITY SET TO ${value}%`, false);
}

// ---------------------------------------------------------------------------
// History / diagnostics
// ---------------------------------------------------------------------------
function saveSessionSummary(index, take) {
  const s = summarizeFrames(take.frames);
  if (s.voicedCount === 0) return;
  window.vtx.historyAppend({
    recordedAt: new Date().toISOString(),
    take: String.fromCharCode(65 + index),
    durationSeconds: take.duration,
    medianPitchHz: s.median,
    p10PitchHz: s.p10,
    p90PitchHz: s.p90,
    voicedPercent: s.voicedPercent,
    brightness: s.brightness,
    weight: s.weight,
    fry: s.fry,
    nasality: s.nasality,
  }).catch(log);
}

async function deleteSessionHistory() {
  try {
    await window.vtx.historyDelete();
    await window.vtx.messageBox({ message: 'Local session-summary history deleted. Audio was never stored in history.' });
  } catch (error) { report(error); }
}

function log(error) { window.vtx.log(error?.stack ?? String(error)).catch(() => {}); }
async function report(error) { log(error); await window.vtx.messageBox({ type: 'error', message: error?.message ?? String(error) }); }

window.addEventListener('beforeunload', () => { clearInterval(state.sessionTimer); engine.dispose(); });

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
applyLanguage();
settings.loadDevices();
settings.showPaths();
