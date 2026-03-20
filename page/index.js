/**
 * page/index.js — Watch App (runs on Amazfit Balance)
 *
 * Tap the button → system voice keyboard opens → user speaks → transcript
 * sent to phone via BLE messaging.
 */

import { createWidget, widget, align, event, prop, createKeyboard, deleteKeyboard, inputType } from '@zos/ui'
import { px } from '@zos/utils'
import { log } from '@zos/utils'

const logger = log.getLogger('VoiceNotes')

const BTN_RADIUS = 80
const BTN_CX     = 240
const BTN_CY     = 265

const STATE = {
  IDLE:    'idle',
  SENDING: 'sending',
  DONE:    'done',
  ERROR:   'error',
}

const UI = {
  [STATE.IDLE]:    { btn: 0xff3333, text: 0xcccccc, label: 'Tap to dictate'  },
  [STATE.SENDING]: { btn: 0x888888, text: 0xffaa00, label: 'Sending…'        },
  [STATE.DONE]:    { btn: 0x22aa44, text: 0x44ff77, label: '✓  Saved!'       },
  [STATE.ERROR]:   { btn: 0x884444, text: 0xff4444, label: 'Error'           },
}

let state      = STATE.IDLE
let refs       = {}
let resetTimer = null

function setState(newState, labelOverride) {
  state = newState
  const ui = UI[newState]
  refs.status.setProperty(prop.TEXT,  labelOverride || ui.label)
  refs.status.setProperty(prop.COLOR, ui.text)
  refs.btn.setProperty(prop.COLOR,    ui.btn)
}

Page({
  build() {
    this._buildUI()
    this._listenToSideService()
  },

  onDestroy() {
    if (resetTimer) clearTimeout(resetTimer)
    try { deleteKeyboard() } catch (_) {}
  },

  _buildUI() {
    createWidget(widget.TEXT, {
      x:         px(40),
      y:         px(50),
      w:         px(400),
      h:         px(44),
      text:      "Captain's Log",
      text_size: px(30),
      color:     0x888888,
      align_h:   align.CENTER_H,
    })

    refs.btn = createWidget(widget.CIRCLE, {
      center_x: px(BTN_CX),
      center_y: px(BTN_CY),
      radius:   px(BTN_RADIUS),
      color:    UI[STATE.IDLE].btn,
    })

    createWidget(widget.TEXT, {
      x:         px(BTN_CX - BTN_RADIUS),
      y:         px(BTN_CY - 34),
      w:         px(BTN_RADIUS * 2),
      h:         px(68),
      text:      '🎙',
      text_size: px(56),
      color:     0xffffff,
      align_h:   align.CENTER_H,
    })

    // Invisible touch target covering the full circle — CIRCLE widget does not
    // support click events in Zepp OS, so we overlay a transparent FILL_RECT.
    createWidget(widget.FILL_RECT, {
      x:     px(BTN_CX - BTN_RADIUS),
      y:     px(BTN_CY - BTN_RADIUS),
      w:     px(BTN_RADIUS * 2),
      h:     px(BTN_RADIUS * 2),
      color: 0x000000,
      alpha: 0,
    }).addEventListener(event.CLICK_UP, () => this._onButtonPress())

    refs.status = createWidget(widget.TEXT, {
      x:         px(40),
      y:         px(BTN_CY + BTN_RADIUS + 24),
      w:         px(400),
      h:         px(48),
      text:      UI[STATE.IDLE].label,
      text_size: px(28),
      color:     UI[STATE.IDLE].text,
      align_h:   align.CENTER_H,
    })
  },

  _onButtonPress() {
    if (state === STATE.SENDING) return
    if (resetTimer) { clearTimeout(resetTimer); resetTimer = null }

    createKeyboard({
      inputType: inputType.VOICE,
      onComplete: (_, result) => {
        deleteKeyboard()
        const text = result && result.data && result.data.trim()
        logger.log('Voice input result:', text)
        if (!text) {
          setState(STATE.IDLE)
          return
        }
        this._sendTranscript(text)
      },
      onCancel: () => {
        deleteKeyboard()
        setState(STATE.IDLE)
      },
    })
  },

  _sendTranscript(text) {
    setState(STATE.SENDING)
    try {
      const ble = require('@zos/ble')
      ble.send(JSON.stringify({
        type:       'transcript',
        transcript: text,
        filename:   'note_' + Date.now(),
        recordedAt: new Date().toISOString(),
      }))
      logger.log('Sent transcript:', text.slice(0, 80))
      setState(STATE.DONE)
      resetTimer = setTimeout(() => setState(STATE.IDLE), 4000)
    } catch (e) {
      const msg = (e && e.message) || String(e)
      logger.error('send failed:', msg)
      setState(STATE.ERROR, msg.slice(0, 40))
      resetTimer = setTimeout(() => setState(STATE.IDLE), 5000)
    }
  },

  _listenToSideService() {
    try {
      const ble = require('@zos/ble')
      ble.addListener('message', (raw) => {
        try {
          const msg = JSON.parse(raw)
          if (msg.status === 'error') logger.error('Phone error:', msg.message)
        } catch (_) {}
      })
    } catch (e) {
      logger.error('addListener failed:', e)
    }
  },
})
