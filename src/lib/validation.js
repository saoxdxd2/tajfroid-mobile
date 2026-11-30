// Small, dependency-free guards for values that come straight from mobile
// keyboards. They never coerce bad input into a plausible-looking number: a
// silent `parseInt(...) || 0` can turn "12abc" into 12 and corrupt stock.

import { m } from './messages.js'

const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/

/**
 * Convert a yyyy-mm-dd value from <input type="date"> to unix seconds at local
 * noon. Returns null for an empty value and for anything that is not a real
 * calendar date (2026-02-31, NaN, Infinity, free text).
 */
export function parseSafeUnixDate(yyyyMmDd) {
  if (yyyyMmDd === null || yyyyMmDd === undefined) return null
  const text = String(yyyyMmDd).trim()
  if (!text) return null
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) return null
  if (month < 1 || month > 12 || day < 1 || day > 31) return null

  const date = new Date(0)
  date.setHours(12, 0, 0, 0)
  date.setFullYear(year, month - 1, day)
  // Date rolls invalid days over (Feb 31 -> Mar 3); reject instead.
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null
  }
  const ms = date.getTime()
  if (!Number.isFinite(ms)) return null
  return Math.floor(ms / 1000)
}

/**
 * Parse a whole stock quantity. Rejects decimals, negatives, NaN/Infinity,
 * scientific notation and values above `max` instead of silently truncating.
 * An empty value maps to `min` (normally 0) unless `required` is set.
 */
export function parseSafeStock(value, { min = 0, max = 1000000, field = m.mobile_field_stock(), required = false } = {}) {
  const text = value === null || value === undefined ? '' : String(value).trim()
  if (!text) {
    if (required) throw new Error(m.mobile_validation_required({ field }))
    return min
  }
  if (!/^[+-]?\d+$/.test(text)) {
    throw new Error(m.mobile_validation_whole_number({ field }))
  }
  const n = Number(text)
  if (!Number.isFinite(n) || !Number.isInteger(n)) {
    throw new Error(m.mobile_validation_whole_number({ field }))
  }
  if (n < min || n > max) {
    throw new Error(m.mobile_validation_range({ field, min, max }))
  }
  return n
}

/**
 * Parse a money amount typed on a mobile keyboard into a canonical decimal
 * string. Accepts an optional comma as the decimal mark ("12,50"), but rejects
 * scientific notation, thousands separators, NaN/Infinity and more than two
 * decimal places instead of silently rounding a typo into a real amount.
 */
export function parseSafeMoney(value, { field = m.mobile_field_amount(), required = false, min = 0, max = 1000000000000, fallback = '0' } = {}) {
  const text = value === null || value === undefined ? '' : String(value).trim().replace(',', '.')
  if (!text) {
    if (required) throw new Error(m.mobile_validation_required({ field }))
    return fallback
  }
  if (!/^\d+(\.\d{1,2})?$/.test(text)) {
    throw new Error(m.mobile_validation_decimals({ field }))
  }
  const n = Number(text)
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new Error(m.mobile_validation_range({ field, min, max }))
  }
  return n.toFixed(2)
}

/**
 * Format a money value for display. Invalid, missing, NaN and Infinity values
 * render as an em dash so a broken record never shows "NaN DH" to the user.
 */
export function formatSafeMoney(value) {
  if (value === null || value === undefined) return '—'
  const text = typeof value === 'string' ? value.trim() : value
  if (text === '') return '—'
  const n = Number(text)
  if (!Number.isFinite(n)) return '—'
  return n.toFixed(2)
}

/** Validate a SKU: required, <= 64 characters, no control characters. */
export function validateSku(value, { max = 64, field = m.mobile_field_sku() } = {}) {
  const sku = String(value ?? '').trim()
  if (!sku) return { ok: false, message: m.mobile_validation_required({ field }) }
  if (CONTROL_CHARS.test(sku)) return { ok: false, message: m.mobile_validation_invalid_chars({ field }) }
  if (Array.from(sku).length > max) return { ok: false, message: m.mobile_validation_max_length({ field, max }) }
  return { ok: true, value: sku }
}

/** Validate a product name: required, <= 160 characters, no control characters. */
export function validateProductName(value, { max = 160, field = m.mobile_field_name() } = {}) {
  const name = String(value ?? '').trim()
  if (!name) return { ok: false, message: m.mobile_validation_required({ field }) }
  if (CONTROL_CHARS.test(name)) return { ok: false, message: m.mobile_validation_invalid_chars({ field }) }
  if (Array.from(name).length > max) return { ok: false, message: m.mobile_validation_max_length({ field, max }) }
  return { ok: true, value: name }
}

/**
 * Validate short free text typed on a phone (job checklist step, signer name,
 * equipment serial). Empty values are rejected by default and control
 * characters are never allowed into a queued payload.
 */
export function validateJobText(value, { field = m.mobile_field_value(), max = 120, required = true } = {}) {
  const text = String(value ?? '').trim()
  if (!text) return required
    ? { ok: false, message: m.mobile_validation_required({ field }) }
    : { ok: true, value: '' }
  if (CONTROL_CHARS.test(text)) return { ok: false, message: m.mobile_validation_invalid_chars({ field }) }
  if (Array.from(text).length > max) return { ok: false, message: m.mobile_validation_max_length({ field, max }) }
  return { ok: true, value: text }
}
