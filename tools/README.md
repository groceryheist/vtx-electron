# Bundled reference-analysis tools

VTX looks here first for the external programs used by the **Reference** tab:

| File (Windows name)   | Purpose                                             | Required for            |
| --------------------- | --------------------------------------------------- | ----------------------- |
| `ffmpeg` / `ffmpeg.exe` | Cuts the selected segment and normalizes it to 44.1 kHz mono 16-bit WAV | Local files and YouTube |
| `yt-dlp` / `yt-dlp.exe` | Downloads the audio track of a permitted YouTube video | YouTube only            |
| `node` / `node.exe`     | JavaScript runtime that yt-dlp uses to solve YouTube player challenges | YouTube (optional but recommended) |

If a program is not in this folder, VTX falls back to the system `PATH`. The
**Settings** tab shows which programs were found.

These binaries are large redistributables and are **not** committed to Git. Copy
them here before running `npm run dist`; electron-builder packages the contents
of this directory into the application's `resources/tools` folder.

Download sources:

- FFmpeg: https://ffmpeg.org/download.html (any static build with `ffmpeg`)
- yt-dlp: https://github.com/yt-dlp/yt-dlp/releases
- Node.js: https://nodejs.org/ (only the `node` executable is needed)

Both FFmpeg (LGPL/GPL) and yt-dlp (Unlicense) ship with their own license
texts; keep those alongside the binaries when redistributing a build.
