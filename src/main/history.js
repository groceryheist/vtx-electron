// Optional session-summary history and the local diagnostic log.
// History never stores audio, only per-take metric summaries (one JSON per line).

import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

function dataDir() {
  const dir = app.getPath('userData');
  try { fs.mkdirSync(dir, { recursive: true }); } catch { /* ignore */ }
  return dir;
}

export function logPath() { return path.join(dataDir(), 'vtx.log'); }
export function historyPath() { return path.join(dataDir(), 'session-history.jsonl'); }

export function logError(text) {
  try {
    fs.appendFileSync(logPath(), `${new Date().toISOString()}  ${text}\n\n`);
  } catch { /* logging must never throw */ }
}

export async function appendHistory(entry) {
  try {
    await fs.promises.appendFile(historyPath(), `${JSON.stringify(entry)}\n`);
    return true;
  } catch (error) {
    logError(error?.stack ?? String(error));
    return false;
  }
}

export async function deleteHistory() {
  try {
    await fs.promises.rm(historyPath(), { force: true });
    return true;
  } catch (error) {
    logError(error?.stack ?? String(error));
    throw error;
  }
}
