// Runs the reference analysis off the main-process event loop.
import { parentPort, workerData } from 'node:worker_threads';
import { analyzeWav } from '../shared/reference-analyzer.js';

try {
  const summary = analyzeWav(new Uint8Array(workerData.wav));
  parentPort.postMessage({ summary });
} catch (error) {
  parentPort.postMessage({ error: error?.message ?? String(error) });
}
