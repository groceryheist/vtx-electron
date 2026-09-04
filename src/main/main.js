// Electron main process. Owns the window, native dialogs, the reference-media
// pipeline (yt-dlp + ffmpeg), and the optional on-disk session history.
// All live audio capture and analysis happens in the renderer.

import { app, BrowserWindow, dialog, ipcMain, session, shell } from 'electron';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { analyzeReference, toolsStatus } from './reference.js';
import { appendHistory, deleteHistory, historyPath, logError, logPath } from './history.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rendererDir = path.join(__dirname, '..', 'renderer');

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1060,
    height: 1020,
    minWidth: 920,
    minHeight: 720,
    title: 'VTX - Vocal Training Exercise',
    backgroundColor: '#070709',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  mainWindow.once('ready-to-show', () => mainWindow?.show());
  mainWindow.on('closed', () => { mainWindow = null; });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.loadFile(path.join(rendererDir, 'index.html'));
}

function registerIpc() {
  ipcMain.handle('vtx:paths', () => ({ logPath: logPath(), historyPath: historyPath(), tools: toolsStatus(), platform: process.platform }));

  ipcMain.handle('vtx:log', (_event, message) => logError(String(message)));

  ipcMain.handle('vtx:message-box', async (_event, options) => {
    const owner = BrowserWindow.fromWebContents(_event.sender) ?? undefined;
    const result = await dialog.showMessageBox(owner, {
      type: options?.type ?? 'info',
      title: 'VTX',
      message: String(options?.message ?? ''),
      buttons: Array.isArray(options?.buttons) && options.buttons.length > 0 ? options.buttons : ['OK'],
      defaultId: 0,
      cancelId: options?.cancelId ?? (Array.isArray(options?.buttons) ? options.buttons.length - 1 : 0),
      noLink: true,
    });
    return result.response;
  });

  ipcMain.handle('vtx:save-wav', async (event, bytes, suggestedName) => {
    const owner = BrowserWindow.fromWebContents(event.sender) ?? undefined;
    const result = await dialog.showSaveDialog(owner, {
      title: 'VTX · Save WAV',
      defaultPath: path.join(app.getPath('music'), String(suggestedName || 'VTX-Take.wav')),
      filters: [{ name: 'WAV audio', extensions: ['wav'] }],
    });
    if (result.canceled || !result.filePath) return null;
    await fs.writeFile(result.filePath, Buffer.from(bytes));
    return result.filePath;
  });

  ipcMain.handle('vtx:choose-media-file', async (event) => {
    const owner = BrowserWindow.fromWebContents(event.sender) ?? undefined;
    const result = await dialog.showOpenDialog(owner, {
      title: 'VTX · Select reference audio/video',
      properties: ['openFile'],
      filters: [
        { name: 'MP3 or MP4 media', extensions: ['mp3', 'mp4'] },
        { name: 'MP3 audio', extensions: ['mp3'] },
        { name: 'MP4 video', extensions: ['mp4'] },
        { name: 'Other media (via FFmpeg)', extensions: ['wav', 'm4a', 'aac', 'flac', 'ogg', 'opus', 'webm', 'mkv', 'mov'] },
      ],
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    return { path: result.filePaths[0], name: path.basename(result.filePaths[0]) };
  });

  ipcMain.handle('vtx:analyze-reference', async (_event, request) => {
    try {
      return await analyzeReference(request);
    } catch (error) {
      logError(error?.stack ?? String(error));
      // Rethrow with a plain message so the renderer shows the reason.
      throw new Error(error?.message ?? String(error));
    }
  });

  ipcMain.handle('vtx:history-append', (_event, entry) => appendHistory(entry));
  ipcMain.handle('vtx:history-delete', () => deleteHistory());
}

app.whenReady().then(() => {
  // Microphone access is the whole point of the app; grant media requests from
  // our own renderer and deny everything else.
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    callback(permission === 'media');
  });
  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => permission === 'media');
  registerIpc();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

process.on('uncaughtException', (error) => {
  logError(error?.stack ?? String(error));
});
