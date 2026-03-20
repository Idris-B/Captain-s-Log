# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Captain's Log** — A Zepp OS app for the Amazfit Balance smartwatch that records voice via the watch's built-in voice keyboard, then sends the transcript over Bluetooth to an Android phone where it is saved as a `.txt` file.

## Build & Deploy Commands

All development uses the **Zeus CLI** (Zepp's official toolchain). No build scripts exist in `package.json`.

```bash
# Install Zeus CLI (one-time global setup)
npm install -g @zeppos/zeus-cli

# Development mode with hot reload
zeus dev

# Build and generate QR code for installation on physical device
zeus preview
```

To install on watch: open Zepp app → Profile → Developer → Scan QR code.

There is no test suite configured for this project.

## Architecture

The app has two runtime environments that communicate via Bluetooth:

### Watch (`voice-notes-watch/page/index.js`)
- Runs directly on the Amazfit Balance
- Presents a single record button; manages UI state machine: `IDLE → SENDING → DONE/ERROR`
- Opens Zepp OS's built-in voice keyboard (`input_method_id: 4` = voice) to capture speech
- Sends transcript JSON over BLE: `{ type: 'transcript', transcript, filename, recordedAt }`

### Side Service (`voice-notes-watch/app-side/index.js`)
- Runs as a background process in the Zepp Android app
- Receives BLE messages from the watch
- Saves transcripts to `/sdcard/Documents/CaptainsLog/recordings/` as `.txt` files
- Falls back to Zepp Settings storage if `fs` module is unavailable
- Sends status confirmation back to watch

### Key Configuration

**`app.json`** — App manifest. Contains `appId: 1107775`, target device `deviceSource` values for Amazfit Balance (`8519936`, `8519937`, `8519939`), and the `device:os.mic` permission.

**`app-side/index.js` — `STT_CONFIG`** — The Google Cloud STT API key and language code live here. An alternative OpenAI Whisper implementation is commented out at the bottom of this file.

## Constraints

- Max recording: ~90 seconds (Bluetooth transfer cap ~2 MB)
- Google STT free tier: 60 min/month
- Audio format: OPUS in OGG container
- On-device transcription is not possible — the Side Service JS sandbox has no access to Android's `SpeechRecognizer`; a cloud API is required
- The `fs` module may not be available in all Zepp Side Service environments — the code gracefully falls back to Settings storage
