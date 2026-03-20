# Voice Notes — Amazfit Balance

Records your voice on the watch, transcribes it via Google Cloud Speech-to-Text (60 min/month free), and saves both the `.opus` audio and a `.txt` transcript to your Android phone.

---

## Architecture

```
[Watch]                              [Phone — Zepp Side Service]
  ├── Tap record                       ├── Receive OPUS file via Bluetooth
  ├── Mic records OPUS audio           ├── Read file → base64-encode
  ├── Tap stop → transfer to phone     ├── POST to Google Cloud STT API
  └── Display status (Saving / Done)   ├── Write transcript .txt file
                                       ├── Backup to Zepp Settings storage
                                       └── Notify watch → "Done ✓"
```

---

## Prerequisites

| Requirement | Notes |
|---|---|
| Node.js ≥ 16 | `node --version` to check |
| Amazfit Balance | Zepp OS 3.x firmware |
| Zepp app (Android) | Developer Mode enabled |
| Google Cloud account | Free — only needs an API key |

---

## Step 1 — Install Zeus CLI

```bash
npm install -g @zeppos/zeus-cli
zeus --version   # verify
```

---

## Step 2 — Initialise a Zeus project

```bash
mkdir voice-notes-watch && cd voice-notes-watch
zeus init
```

When prompted by the interactive wizard:

- **Template** → `Empty App`
- **API Level** → `3.0`
- **Target device** → scroll to `Amazfit Balance` and select it

This generates the scaffolding and a correct `app.json` with the right `deviceSource`. The `app.json` in this repo already has the correct `deviceSource` values for the Amazfit Balance (`8519936`, `8519937`, `8519939`).

---

## Step 3 — Copy project files

Copy these files into the `voice-notes-watch/` directory created by Zeus, overwriting anything with the same name:

```
app.js
app.json                 ← merge the platforms array from zeus init
page/home/index.js
app-side/index.js
```

---

## Step 4 — Set up Google Cloud STT (free)

1. Go to [console.cloud.google.com](https://console.cloud.google.com) and create a project (e.g., *VoiceNotes*)
2. Navigate to **APIs & Services → Library** → search `Cloud Speech-to-Text` → **Enable**
3. Go to **APIs & Services → Credentials → + Create Credentials → API Key**
4. Copy the key and paste it into `app-side/index.js`:

```javascript
const STT_CONFIG = {
  googleApiKey:    'AIza...YOUR_KEY_HERE',   // ← here
  languageCode:    'en-US',                  // change for other locales
  sampleRateHertz: 16000,
}
```

> **Supported language codes:** `fr-FR`, `es-ES`, `de-DE`, `ar-SA`, etc.
> Full list: https://cloud.google.com/speech-to-text/docs/languages

---

## Step 5 — Enable Developer Mode on your phone

In the **Zepp** Android app:
**Profile → Settings → About → tap the version number 7 times**

A *Developer Mode* option will appear in Settings.

---

## Step 6 — Build & deploy

```bash
# Start the dev server and watch for changes
zeus dev

# OR compile and push to a real device via QR code
zeus preview
```

To install on your watch, open the Zepp app → **Profile → Developer → Scan QR code** and point it at the QR shown by `zeus preview`.

---

## Where are the files saved?

Files land in the Zepp app's external storage on Android:

```
/sdcard/Android/data/com.huami.watch.hmwatchmanager/files/
```

Access options:
- **USB** → connect phone to computer, enable File Transfer, navigate to that path
- **Files app** → enable *Show hidden / system files* in the Files app settings
- **ADB** → `adb pull /sdcard/Android/data/com.huami.watch.hmwatchmanager/files/ .`

Each recording produces two files:

```
voicenote_1710000000000.opus   ← raw audio (playable in VLC, ffmpeg, etc.)
voicenote_1710000000000.txt    ← transcript with timestamp header
```

> The transcript is also backed up to Zepp Settings storage as a JSON record, so it survives even if the file-write step fails.

---

## Limits & constraints

| Item | Detail |
|---|---|
| Max recording time | ~90 s (Bluetooth transfer cap ~2 MB) |
| Google STT free tier | 60 min / month |
| Audio format | OPUS in OGG container (Zepp OS `codec.OPUS`) |
| On-device transcription | Not possible — the Side Service JS sandbox has no access to Android's `SpeechRecognizer`. A cloud API is required. |

---

## Swapping to OpenAI Whisper

An alternative `_transcribe()` implementation using the OpenAI Whisper API is included at the bottom of `app-side/index.js` as a commented-out block. Whisper costs ~$0.006/min with no free tier, but has excellent accuracy and multilingual support without needing a language code.

---

## Troubleshooting

**"Transfer failed" on watch**
Ensure Bluetooth is connected and the Zepp app is open and in the foreground on your phone.

**Watch shows "Saving to phone…" indefinitely**
The Side Service may not have started. Toggle Developer Mode off/on in the Zepp app, re-deploy with `zeus preview`, and re-scan the QR code.

**"(no speech detected)" from STT**
The OPUS file was saved but the API found no speech. Check: was the watch mic near your mouth? Check the audio file in VLC. Also verify `sampleRateHertz` in `STT_CONFIG` matches what the Zepp OS recorder actually uses (see Zepp docs for `codec.OPUS` default rate).

**`fs` not available / transcript only in Settings**
The Zepp Side Service JS runtime may not expose Node's `fs` module. In that case, transcripts are accessible via Zepp Settings storage. You can read them with a small companion Settings page — see Zepp OS docs on the `setting` module.

**Google API 403 / quota exceeded**
You've hit the 60 min/month free tier. Either wait for the monthly reset, enable billing on your Google Cloud project, or switch to the Whisper implementation.
