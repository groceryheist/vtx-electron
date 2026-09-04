# VTX — Vocal Training Exercise (cross-platform)

VTX is a lightweight desktop application for intensive voice training and
language practice. It provides live acoustic feedback, structured drills, and
A/B recordings. This repository is a JavaScript/Electron port of
[VTX-Windows](https://github.com/stray-dawgz/VTX-Windows) (a C# Windows Forms
app) that runs on Windows, macOS, and Linux.

The port keeps the original analyzer numerically identical: the same
autocorrelation pitch tracker, Goertzel-based spectral proxies, formant-peak
estimates, thresholds, smoothing constants, and the original self-test.

## Download and run

1. Download the archive for your platform from the latest GitHub Release
   (`VTX-win-x64.zip`, `VTX-mac-*.dmg`, or `VTX-linux-x64.AppImage`).
2. Extract or mount it and run **VTX**.
3. Select your microphone and live-monitor output under **Settings**, then run
   the three-second input calibration in a quiet room.

Unsigned community builds may trigger SmartScreen (Windows) or Gatekeeper
(macOS) warnings. Verify that the download came from this repository's Releases
page before running it.

## Features

- Live pitch graph retaining the most recent 30 seconds
- Female-associated `170 Hz+`, overlap `130–170 Hz`, and male-associated `<130 Hz` reference bands
- Microphone sensitivity slider and automatic noise-floor calibration
- Pitch, pitch range, relative level, spectral brightness, stability, and confidence
- Separate vocal-fry, vocal-weight, and nasal-resonance proxy trackers
- Microphone-relative F1, F2, and F3 spectral-peak estimates with confidence
- Structured training drills, including controlled formant work
- Live microphone monitoring with selectable input and output devices
- Two-slot A/B recording studio with synchronized contours and metric summaries
- In-memory replay, explicit WAV export, and optional summary-only history
- YouTube segment analysis using `MM:SS` start and end controls
- Local MP3 and MP4 reference analysis
- Reference playback synchronized to its graph
- Drag-to-select reference ranges with looping
- Separate live and reference measurements for direct comparison
- English, Japanese, Mandarin Chinese, Ukrainian, Russian, Korean, and Spanish display options
- Language-specific prosody documentation, gender-associated pattern notes, and terminology appendix
- Dark black-and-red interface with scrollable pages

## Reference analysis

VTX can analyze either a local MP3/MP4 file or a permitted segment from a
YouTube video. YouTube extraction requires an internet connection.

The reference workflow uses two external programs:

- **FFmpeg** cuts and normalizes the segment (required for local files and YouTube).
- **yt-dlp** downloads the audio track of a YouTube video (required for YouTube).
  yt-dlp can use a **Node.js** runtime to solve YouTube player challenges; VTX
  passes one along when it is available.

VTX looks for these in the application's `tools` folder first (see
[`tools/README.md`](tools/README.md)) and then on the system `PATH`. The
**Settings** tab shows which programs were found. Official release archives
include them; source checkouts do not, so install them or copy them into
`tools/` before running from source.

After analysis, drag across the reference graph to select a smaller range. The
selected range can be replayed once or looped while its playback cursor follows
the contour.

YouTube may occasionally reject automated media requests with HTTP 403 because
its delivery rules change. Trying again later or analyzing a local file you are
permitted to use is the most reliable fallback.

Only analyze media you own or have permission or legal authority to use.

## Recording and privacy

- Live analysis is performed locally on the computer.
- A/B takes are retained in memory while VTX is open.
- Recordings are written to disk only when **Save** is selected.
- Closing VTX clears unsaved in-memory takes.
- Reference audio is normalized in a temporary file and deleted after analysis.
- Optional session history is disabled by default and stores metric summaries, never audio.
- The optional history can be deleted from **Settings**.
- Local diagnostic logs contain errors and operational information, not captured audio.

The application does not include accounts, advertising, cloud storage, or telemetry.

Data locations (shown on the Settings tab):

| Platform | Log and history folder                        |
| -------- | --------------------------------------------- |
| Windows  | `%AppData%\VTX\`                              |
| macOS    | `~/Library/Application Support/VTX/`          |
| Linux    | `~/.config/VTX/`                              |

## Understanding the measurements

Pitch in hertz is only one component of perceived voice and gender. Resonance,
vowel production, source quality, articulation, prosody, language, dialect, and
listener expectations also matter.

Brightness, vocal weight, vocal fry, nasality, formants, and language indicators
are microphone-derived estimates or proxies. They are most useful for comparing
repeated takes recorded with the same microphone, distance, room, phrase, and
level. They are not universal scores or identity tests. Consumer microphones
cannot directly measure physical vocal-fold behavior, airflow, or velopharyngeal
closure.

Use the in-app **Appendix** for definitions and the **Language metrics** tab for
language-specific interpretation.

## Recommended workflow

1. Use the same microphone position and room for each session.
2. Calibrate the input while silent.
3. Practice one drill and phrase at a time.
4. Record Take A.
5. Change one technique rather than several at once.
6. Record Take B and compare the contours and summary metrics.
7. Save only the takes you intentionally want to keep.

If monitoring causes feedback, use headphones or turn the live monitor off.

## Build from source

Requirements: Node.js 20 or newer and npm.

```bash
npm install
npm start          # run the app
npm test           # analyzer self-test and unit tests
npm run dist       # package for the current platform into dist/
```

`npm run dist:win`, `dist:mac`, and `dist:linux` target a specific platform
(cross-building generally requires that platform's host). Copy `ffmpeg`,
`yt-dlp`, and optionally `node` into `tools/` before packaging so they ship in
`resources/tools`.

The Electron smoke test launches the real app against a fake microphone, clicks
through every tab and language, records and replays a take, runs the reference
pipeline when FFmpeg is present, and saves screenshots to `test/smoke/out`:

```bash
xvfb-run -a node test/smoke/electron-smoke.mjs   # Linux without a display
node test/smoke/electron-smoke.mjs               # with a display
```

## Project layout

```
src/main/       Electron main process: window, dialogs, yt-dlp/ffmpeg pipeline, history
src/preload.cjs Sandboxed IPC bridge exposed to the renderer as window.vtx
src/renderer/   UI: audio engine (Web Audio + AudioWorklet), panels, canvas charts
src/shared/     Platform-independent analyzer, WAV helpers, statistics, i18n, content
test/           node:test suites and the Electron smoke test
tools/          Drop-in location for ffmpeg / yt-dlp / node binaries (not committed)
```

## Technology and licenses

VTX is an Electron application written in plain JavaScript (ES modules) with no
runtime dependencies beyond Electron. Audio capture, monitoring, and playback
use the Web Audio API. Reference-media handling uses FFmpeg and yt-dlp. License
notices are in `THIRD-PARTY-NOTICES.txt`.

## Contributing

Bug reports should include the operating system and version, microphone model,
input/output device selection, the action that failed, and the relevant text
from the log file shown on the Settings tab. Do not attach private voice
recordings unless you intentionally choose to share them.
