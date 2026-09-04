// Web Audio replacement for AudioCapture (NAudio WaveIn), AudioMonitor
// (WaveOut) and SoundPlayer. One AudioContext at 44.1 kHz drives capture,
// live monitoring, and WAV replay.

import { SAMPLE_RATE } from '../shared/voice-analyzer.js';

export class AudioEngine {
  constructor() {
    this.context = null;
    this.stream = null;
    this.source = null;
    this.worklet = null;
    this.monitorGain = null;
    this.inputDeviceId = '';
    this.outputDeviceId = '';
    this.running = false;
    this.monitoring = false;
    this.onSamples = null;
    this.player = null;
  }

  /** Lists microphones and outputs. Labels are empty until permission was granted once. */
  static async devices() {
    const all = await navigator.mediaDevices.enumerateDevices();
    const inputs = all.filter((d) => d.kind === 'audioinput').map((d, i) => ({ id: d.deviceId, label: d.label || `Microphone ${i + 1}` }));
    const outputs = all.filter((d) => d.kind === 'audiooutput').map((d, i) => ({ id: d.deviceId, label: d.label || `Output ${i + 1}` }));
    return { inputs: inputs.length > 0 ? inputs : [{ id: '', label: 'Default microphone' }], outputs };
  }

  async ensureContext() {
    if (!this.context) {
      this.context = new AudioContext({ sampleRate: SAMPLE_RATE, latencyHint: 'interactive' });
      await this.context.audioWorklet.addModule(new URL('./capture-worklet.js', import.meta.url));
      this.monitorGain = this.context.createGain();
      this.monitorGain.gain.value = 0;
      this.monitorGain.connect(this.context.destination);
      if (this.outputDeviceId) await this.applySink();
    }
    if (this.context.state === 'suspended') await this.context.resume();
    return this.context;
  }

  selectInput(deviceId) {
    if (this.running) throw new Error('Stop the session before changing microphones.');
    this.inputDeviceId = deviceId || '';
  }

  async selectOutput(deviceId) {
    if (this.monitoring) throw new Error('Turn monitoring off before changing output devices.');
    this.outputDeviceId = deviceId || '';
    if (this.context) await this.applySink();
  }

  async applySink() {
    if (typeof this.context.setSinkId !== 'function') return;
    try { await this.context.setSinkId(this.outputDeviceId || ''); } catch (error) { throw new Error(`Output device unavailable: ${error.message}`); }
  }

  /** Start microphone capture; `onSamples(Float32Array)` fires every 2048 samples. */
  async start() {
    if (this.running) return;
    const context = await this.ensureContext();
    const constraints = {
      audio: {
        deviceId: this.inputDeviceId ? { exact: this.inputDeviceId } : undefined,
        channelCount: 1,
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    };
    this.stream = await navigator.mediaDevices.getUserMedia(constraints);
    this.source = context.createMediaStreamSource(this.stream);
    this.worklet = new AudioWorkletNode(context, 'vtx-capture', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1, processorOptions: { frameSize: 2048 } });
    this.worklet.port.onmessage = (event) => { if (this.running && this.onSamples) this.onSamples(event.data); };
    this.source.connect(this.worklet);
    this.source.connect(this.monitorGain);
    this.running = true;
  }

  stop() {
    if (!this.running && !this.stream) return;
    this.running = false;
    try { this.source?.disconnect(); } catch { /* ignore */ }
    try { this.worklet?.disconnect(); } catch { /* ignore */ }
    if (this.worklet) this.worklet.port.onmessage = null;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.source = null; this.worklet = null; this.stream = null;
    this.setMonitor(false);
  }

  setMonitor(enabled) {
    this.monitoring = enabled;
    if (this.monitorGain) this.monitorGain.gain.setTargetAtTime(enabled ? 1 : 0, this.context.currentTime, 0.01);
  }

  /**
   * Play WAV bytes. Returns a handle with `stop()`; `onProgress(seconds)` runs
   * each animation frame and `onEnded()` when playback reaches the end.
   */
  async play(wavBytes, { onProgress, onEnded } = {}) {
    this.stopPlayback();
    const context = await this.ensureContext();
    const copy = wavBytes.slice().buffer;
    const buffer = await context.decodeAudioData(copy);
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.connect(context.destination);
    const startedAt = context.currentTime;
    const handle = { node, stopped: false, duration: buffer.duration };
    const tick = () => {
      if (handle.stopped) return;
      const elapsed = context.currentTime - startedAt;
      onProgress?.(elapsed, buffer.duration);
      if (elapsed < buffer.duration) handle.raf = requestAnimationFrame(tick);
    };
    node.onended = () => {
      if (handle.stopped) return;
      handle.stopped = true;
      cancelAnimationFrame(handle.raf);
      if (this.player === handle) this.player = null;
      onEnded?.();
    };
    handle.stop = () => {
      if (handle.stopped) return;
      handle.stopped = true;
      cancelAnimationFrame(handle.raf);
      try { node.stop(); } catch { /* already stopped */ }
      node.disconnect();
      if (this.player === handle) this.player = null;
    };
    this.player = handle;
    node.start();
    handle.raf = requestAnimationFrame(tick);
    return handle;
  }

  stopPlayback() { this.player?.stop(); this.player = null; }

  async dispose() {
    this.stop();
    this.stopPlayback();
    if (this.context) { try { await this.context.close(); } catch { /* ignore */ } }
    this.context = null;
  }
}
