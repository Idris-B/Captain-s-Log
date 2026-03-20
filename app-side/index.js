/**
 * app-side/index.js — Side Service (runs on Android inside the Zepp app)
 *
 * Responsibilities:
 *   1. Receive the transcript text sent from the watch via messaging
 *   2. Save it as a .txt file in OUTPUT_DIR
 *   3. Back up the record to Zepp Settings storage
 */

import { messaging } from '@zos/ble'

// ── Config ───────────────────────────────────────────────────────────────────

const OUTPUT_DIR = '/sdcard/Documents/CaptainsLog/recordings'

// ── Side Service entry point ──────────────────────────────────────────────────

AppSideService({

  onInit() {
    console.log('[VoiceNotes] Side Service initialised')
    this._listenForTranscripts()
  },

  onDestroy() {
    console.log('[VoiceNotes] Side Service destroyed')
  },

  _listenForTranscripts() {
    messaging.peerSocket.addListener('message', async (raw) => {
      try {
        const msg = JSON.parse(raw)
        if (msg.type !== 'transcript') return

        const { transcript, filename, recordedAt } = msg
        console.log('[VoiceNotes] Received transcript for:', filename)
        console.log('[VoiceNotes] Transcript:', transcript)

        const transcriptPath = OUTPUT_DIR + '/' + filename.replace(/\.[^.]+$/, '') + '.txt'

        await this._ensureDir(OUTPUT_DIR)
        await this._writeTextFile(transcriptPath, this._formatTranscript(transcript, filename, recordedAt))

        // Backup to Zepp Settings storage
        settings.setItem(
          `note_${Date.now()}`,
          JSON.stringify({ transcriptPath, transcript, savedAt: new Date().toISOString() })
        )

        console.log('[VoiceNotes] Transcript saved to:', transcriptPath)
        messaging.peerSocket.send(JSON.stringify({ status: 'saved', path: transcriptPath }))

      } catch (err) {
        console.error('[VoiceNotes] Error saving transcript:', err.message || err)
        messaging.peerSocket.send(JSON.stringify({ status: 'error', message: String(err.message || err) }))
      }
    })
  },

  // ── File I/O ────────────────────────────────────────────────────────────────

  async _ensureDir(dir) {
    try {
      const fs = require('fs')                                    // eslint-disable-line
      fs.mkdirSync(dir, { recursive: true })
    } catch (_) {}
  },

  async _writeTextFile(path, content) {
    try {
      const fs = require('fs')                                    // eslint-disable-line
      fs.writeFileSync(path, content, 'utf8')
      console.log('[VoiceNotes] Transcript written to:', path)
    } catch (_) {
      console.warn('[VoiceNotes] Could not write file (fs unavailable). Saved to Settings only.')
    }
  },

  _formatTranscript(text, filename, recordedAt) {
    return [
      `Recorded: ${recordedAt}`,
      `Source:   ${filename}`,
      ``,
      text,
    ].join('\n')
  },
})
