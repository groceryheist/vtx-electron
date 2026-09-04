// Reference-media pipeline: optional yt-dlp download, ffmpeg normalization to
// 44.1 kHz mono 16-bit WAV, then the shared analyzer in a worker thread.
// Port of ReferencePanel.AnalyzeAsync minus the UI.

import { app } from 'electron';
import { execFile, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAX_SEGMENT_SECONDS = 120;

function exeName(name) { return process.platform === 'win32' ? `${name}.exe` : name; }

/** Directory holding bundled ffmpeg / yt-dlp / node binaries, if any. */
export function toolsDir() {
  return app.isPackaged ? path.join(process.resourcesPath, 'tools') : path.join(__dirname, '..', '..', 'tools');
}

const toolCache = new Map();

/** Resolve a tool: bundled copy first, then PATH. Returns null when missing. */
export function findTool(name) {
  if (toolCache.has(name)) return toolCache.get(name);
  let found = null;
  const bundled = path.join(toolsDir(), exeName(name));
  if (fs.existsSync(bundled)) found = bundled;
  else {
    const probe = process.platform === 'win32' ? spawnSync('where', [name], { encoding: 'utf8' }) : spawnSync('which', [name], { encoding: 'utf8' });
    if (probe.status === 0 && probe.stdout.trim()) found = probe.stdout.trim().split(/\r?\n/)[0];
  }
  // Only cache hits so a tool installed while the app is running is picked up.
  if (found) toolCache.set(name, found);
  return found;
}

export function toolsStatus() {
  return { dir: toolsDir(), ffmpeg: findTool('ffmpeg'), ytdlp: findTool('yt-dlp'), node: findTool('node') };
}

function run(file, args, { timeoutMs = 10 * 60 * 1000 } = {}) {
  return new Promise((resolve) => {
    execFile(file, args, { windowsHide: true, timeout: timeoutMs, maxBuffer: 16 * 1024 * 1024 }, (error, stdout, stderr) => {
      resolve({ code: error ? (typeof error.code === 'number' ? error.code : 1) : 0, stdout: String(stdout ?? ''), stderr: String(stderr ?? '') + (error && typeof error.code !== 'number' ? `\n${error.message}` : '') });
    });
  });
}

function isYouTube(text) {
  try {
    const url = new URL(text);
    return /(^|\.)youtube\.com$|(^|\.)youtu\.be$/i.test(url.hostname);
  } catch { return false; }
}

function runAnalysisWorker(wavBytes) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./analysis-worker.js', import.meta.url), { workerData: { wav: wavBytes }, transferList: [wavBytes.buffer] });
    worker.once('message', (message) => { if (message?.error) reject(new Error(message.error)); else resolve(message.summary); });
    worker.once('error', reject);
    worker.once('exit', (code) => { if (code !== 0) reject(new Error(`Analysis worker exited with code ${code}.`)); });
  });
}

/**
 * @param {{ url?: string, filePath?: string, start: number, end: number }} request
 * @returns {Promise<{ summary: object, wav: Uint8Array, duration: number }>}
 */
export async function analyzeReference(request) {
  const start = Math.max(0, Math.trunc(Number(request?.start) || 0));
  const end = Math.max(0, Math.trunc(Number(request?.end) || 0));
  const filePath = typeof request?.filePath === 'string' && request.filePath ? request.filePath : null;
  const url = typeof request?.url === 'string' ? request.url.trim() : '';
  const hasLocalFile = filePath !== null && fs.existsSync(filePath);
  if (!hasLocalFile && !isYouTube(url)) throw new Error('Enter a valid YouTube URL or choose an MP3/MP4 file.');
  if (end <= start || end - start > MAX_SEGMENT_SECONDS) throw new Error('End must follow start; segments are limited to two minutes.');

  const ffmpeg = findTool('ffmpeg');
  const ytdlp = hasLocalFile ? null : findTool('yt-dlp');
  if (!ffmpeg) throw new Error(`FFmpeg was not found. Place ffmpeg in ${toolsDir()} or install it on your PATH.`);
  if (!hasLocalFile && !ytdlp) throw new Error(`yt-dlp was not found. Place yt-dlp in ${toolsDir()} or install it on your PATH.`);

  const temp = path.join(app.getPath('temp'), 'VTX', randomUUID().replace(/-/g, ''));
  await fs.promises.mkdir(temp, { recursive: true });
  const sourceTemplate = path.join(temp, 'source.%(ext)s');
  const normalized = path.join(temp, 'normalized.wav');
  try {
    let source = filePath;
    if (!hasLocalFile) {
      const node = findTool('node');
      let jsRuntime = node ? ['--js-runtimes', `node:${node}`] : [];
      const attempts = [
        ['-f', 'ba[abr<=160]/ba'],
        ['--extractor-args', 'youtube:player_client=web_safari', '-f', 'ba[protocol*=m3u8]/ba'],
      ];
      const errors = [];
      source = null;
      for (let i = 0; i < attempts.length; i++) {
        for (const old of await fs.promises.readdir(temp)) if (old.startsWith('source.')) await fs.promises.rm(path.join(temp, old), { force: true });
        const result = await run(ytdlp, ['--no-playlist', '--quiet', '--no-part', ...jsRuntime, '-o', sourceTemplate, ...attempts[i], url]);
        const produced = (await fs.promises.readdir(temp)).find((name) => name.startsWith('source.'));
        if (result.code === 0 && produced) { source = path.join(temp, produced); break; }
        if (jsRuntime.length > 0 && /js-runtimes/.test(result.stderr)) {
          // Older yt-dlp releases predate --js-runtimes; retry the same route without it.
          jsRuntime = [];
          i--;
          continue;
        }
        errors.push(result.stderr);
      }
      if (!source) {
        const detail = errors.filter((x) => x.trim()).join('\n');
        if (/403/.test(detail)) throw new Error('YouTube rejected both the normal and Safari/HLS media routes (403). This video may require a logged-in session or a Proof-of-Origin token.');
        throw new Error(detail.length > 400 ? detail.slice(0, 400) : detail || 'yt-dlp did not produce a media file.');
      }
    }
    const duration = end - start;
    const convert = await run(ffmpeg, ['-y', '-v', 'error', '-ss', String(start), '-t', String(duration), '-i', source, '-ar', '44100', '-ac', '1', '-c:a', 'pcm_s16le', normalized]);
    if (convert.code !== 0 || !fs.existsSync(normalized)) throw new Error(`Audio normalization failed: ${convert.stderr.trim()}`);
    const wavBuffer = await fs.promises.readFile(normalized);
    const wav = new Uint8Array(wavBuffer.buffer.slice(wavBuffer.byteOffset, wavBuffer.byteOffset + wavBuffer.byteLength));
    const summary = await runAnalysisWorker(new Uint8Array(wav));
    return { summary, wav, duration };
  } finally {
    // Reference audio is normalized in a temporary file and deleted after analysis.
    await fs.promises.rm(temp, { recursive: true, force: true }).catch(() => {});
  }
}
