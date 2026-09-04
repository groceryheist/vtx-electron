// Port of SettingsPanel: device pickers, calibration, history toggle, diagnostics.

import { AudioEngine } from './audio.js';

const $ = (id) => document.getElementById(id);
const HISTORY_KEY = 'vtx.keepHistory';

export class SettingsPanel {
  constructor({ onMicrophoneChanged, onOutputChanged, onCalibrate, onDeleteHistory }) {
    this.microphone = $('microphone');
    this.output = $('output');
    this.keepHistoryBox = $('keepHistory');
    try { this.keepHistoryBox.checked = localStorage.getItem(HISTORY_KEY) === '1'; } catch { /* ignore */ }
    this.keepHistoryBox.addEventListener('change', () => { try { localStorage.setItem(HISTORY_KEY, this.keepHistoryBox.checked ? '1' : '0'); } catch { /* ignore */ } });
    this.microphone.addEventListener('change', () => onMicrophoneChanged(this.microphone.value));
    this.output.addEventListener('change', () => onOutputChanged(this.output.value));
    $('calibrate').addEventListener('click', () => onCalibrate());
    $('deleteHistory').addEventListener('click', () => onDeleteHistory());
    $('refreshDevices').addEventListener('click', () => this.loadDevices());
    if (navigator.mediaDevices?.addEventListener) navigator.mediaDevices.addEventListener('devicechange', () => this.loadDevices());
  }

  get keepHistory() { return this.keepHistoryBox.checked; }

  async loadDevices() {
    try {
      const { inputs, outputs } = await AudioEngine.devices();
      const previousInput = this.microphone.value, previousOutput = this.output.value;
      this.microphone.replaceChildren(...inputs.map((d) => option(d.id, d.label)));
      this.output.replaceChildren(option('', 'System default output'), ...outputs.map((d) => option(d.id, d.label)));
      if ([...this.microphone.options].some((o) => o.value === previousInput)) this.microphone.value = previousInput;
      if ([...this.output.options].some((o) => o.value === previousOutput)) this.output.value = previousOutput;
      const labeled = inputs.some((d) => d.label && !/^Microphone \d+$/.test(d.label));
      $('deviceNote').textContent = labeled ? '' : 'Device names appear after the first microphone permission grant. Start a session, then refresh.';
    } catch (error) {
      $('deviceNote').textContent = `Device enumeration failed: ${error.message}`;
    }
  }

  async showPaths() {
    try {
      const info = await window.vtx.paths();
      $('logPathLabel').textContent = `Errors are logged without audio at: ${info.logPath}`;
      $('historyPathLabel').textContent = `History file: ${info.historyPath}`;
      const tools = info.tools;
      const line = (name, found) => `${name}: ${found ? found : 'NOT FOUND'}`;
      $('toolsStatus').textContent = `${line('FFmpeg', tools.ffmpeg)}  ·  ${line('yt-dlp', tools.ytdlp)}  ·  ${line('Node (yt-dlp JS runtime)', tools.node)}\nBundled tools are read from ${tools.dir}; otherwise the system PATH is searched. FFmpeg is required for local files; yt-dlp is also required for YouTube.`;
      $('toolsStatus').style.whiteSpace = 'pre-wrap';
    } catch (error) {
      $('logPathLabel').textContent = `Diagnostics unavailable: ${error.message}`;
    }
  }

  setCalibrationStatus(text, active) {
    $('calibrationStatus').textContent = text;
    $('calibrate').disabled = active;
  }
}

function option(value, label) {
  const o = document.createElement('option');
  o.value = value; o.textContent = label;
  return o;
}
