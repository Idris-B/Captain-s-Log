/**
 * app.js — App lifecycle hooks
 *
 * Zepp OS calls these when the mini-program is launched or closed.
 * Keep this file lean; all real logic lives in the page and the Side Service.
 */

App({
  onCreate() {
    console.log('[VoiceNotes] App created')
  },

  onDestroy() {
    console.log('[VoiceNotes] App destroyed')
  },
})
