// Typed Paraglide message namespace plus the small runtime helpers that used to
// live in copy.js. Translations are bundled offline by the Vite plugin.
import { m } from '../../paraglide/messages'

export { m }

export function friendlyMessage(input) {
  if (!input) return m.mobile_request_failed()

  const err = typeof input === 'string' ? { message: input } : input
  const raw = String(err?.message || err?.error || input || '').trim()
  const message = raw.replace(/^error:\s*/i, '')
  const code = String(err?.code || '')

  if (code === 'PAIR_FAILED' || /pair(ing)? fail|appairage.*(échec|impossible)/i.test(message)) return m.mobile_pair_failed()
  if (code === 'NOT_CONNECTED' || /relay url is not configured|not configured|non configur/i.test(message)) return m.mobile_not_connected()
  if (code === 'OFFLINE' || /offline|failed to fetch|network|enotfound|econnrefused|timed? ?out|aborted|hors ligne/i.test(message)) return m.mobile_offline_error()
  if (code === 'SESSION_EXPIRED' || /401|unauthori[sz]ed|expired|revoked|invalid token|forbidden|expiré|révoqué/i.test(message)) return m.mobile_session_expired()
  if (code === 'CONFLICT' || /409|conflict|conflit/i.test(message)) return m.mobile_conflict()
  if (code === 'DUPLICATE' || /duplicate|unique constraint|déjà utilisé/i.test(message)) return m.mobile_duplicate()
  if (/5\d\d|internal server|unavailable|indisponible/i.test(message)) return m.mobile_server_problem()

  if (!message || /^\[object /i.test(message) || /https?:\/\/|bearer |authorization|sqlite_|sql:|relayurl/i.test(message)) {
    return m.mobile_request_failed()
  }
  if (/^(?:failed to|could not|invalid|indexeddb|upload failed|catalog refresh failed|pair failed)\b/i.test(message)) {
    return m.mobile_request_failed()
  }
  return message
}

export function jobStatusLabel(status) {
  const key = `mobile_jobs_statuses_${String(status).replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()}`
  return typeof m[key] === 'function' ? m[key]() : String(status)
}

export function jobNextLabel(status) {
  const key = `mobile_jobs_next_${String(status).replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()}`
  return typeof m[key] === 'function' ? m[key]() : String(status)
}

export function queueStatusLabel(status) {
  const key = `mobile_queue_status_${String(status).replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase()}`
  return typeof m[key] === 'function' ? m[key]() : String(status)
}

/** Localized short duration used inside the SLA ICU messages. */
export function formatDuration(value) {
  const n = Number.isFinite(Number(value)) ? Math.abs(Math.trunc(Number(value))) : 0
  if (n < 60) return m.mobile_duration_minutes({ count: n })
  const hours = Math.floor(n / 60)
  if (hours < 24) return m.mobile_duration_hours({ count: hours })
  const days = Math.floor(hours / 24)
  return days === 1 ? m.mobile_duration_day({ count: days }) : m.mobile_duration_days({ count: days })
}
