import { defineStore } from 'pinia'
import { m } from '../lib/messages.js'
import { ref } from 'vue'

export const useDeviceStore = defineStore('device', () => {
  const deviceToken = ref(localStorage.getItem('deviceToken') || '')
  const deviceId = ref(localStorage.getItem('deviceId') || '')
  const deviceUUID = ref(localStorage.getItem('deviceUUID') || '')
  const stayLoggedIn = ref(localStorage.getItem('stayLoggedIn') !== 'false')
  const relayUrl = ref(localStorage.getItem('relayUrl') || '')
  const desktopPublicKey = ref(localStorage.getItem('desktopPublicKey') || '')

  // Generate a persistent device UUID once and reuse it for all future pairing.
  if (!deviceUUID.value) {
    deviceUUID.value = (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID()
      : `dev-${Date.now()}-${Math.random().toString(36).slice(2)}`
    localStorage.setItem('deviceUUID', deviceUUID.value)
  }

  async function pair(pairingCode, targetDeviceId = '') {
    const res = await fetch(`${relayUrl.value}/api/pair`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pairingCode: pairingCode || undefined,
        deviceId: targetDeviceId || deviceUUID.value || undefined,
        auto: !pairingCode && !!targetDeviceId,
        deviceName: 'phone',
      }),
    })
    if (!res.ok) throw new Error(m.mobile_pair_failed())
    const data = await res.json()
    deviceToken.value = data.deviceToken
    deviceId.value = data.deviceId
    localStorage.setItem('deviceToken', data.deviceToken)
    localStorage.setItem('deviceId', data.deviceId)
    if (stayLoggedIn.value) localStorage.setItem('stayLoggedIn', 'true')
  }

  function setRelayUrl(url) { relayUrl.value = url; localStorage.setItem('relayUrl', url) }
  function setDesktopPublicKey(key) { desktopPublicKey.value = key; localStorage.setItem('desktopPublicKey', key) }

  // Called when the relay rejects a stored token. Keep the relay address and
  // public key so re-pairing can reuse them, but clear the stale identity.
  // NOTE: this must ONLY be called on explicit auth failure (401/404), never on
  // network errors / offline — the user must stay logged in unless they log out.
  function clearSession() {
    deviceToken.value = ''
    deviceId.value = ''
    localStorage.removeItem('deviceToken')
    localStorage.removeItem('deviceId')
  }

  function logout() {
    deviceToken.value = ''
    deviceId.value = ''
    deviceUUID.value = ''
    desktopPublicKey.value = ''
    stayLoggedIn.value = false
    localStorage.removeItem('deviceToken')
    localStorage.removeItem('deviceId')
    localStorage.removeItem('deviceUUID')
    localStorage.removeItem('desktopPublicKey')
    localStorage.setItem('stayLoggedIn', 'false')
  }

  // Auto-relog on app load: restore from persisted storage (already done via ref
  // initializers above). Returns true if a session was restored.
  function restoreSession() {
    const tok = localStorage.getItem('deviceToken') || ''
    const id = localStorage.getItem('deviceId') || ''
    if (tok && id) {
      deviceToken.value = tok
      deviceId.value = id
      return true
    }
    return false
  }

  return {
    deviceToken, deviceId, deviceUUID, stayLoggedIn, relayUrl, desktopPublicKey,
    pair, setRelayUrl, setDesktopPublicKey, clearSession, logout, restoreSession,
  }
})