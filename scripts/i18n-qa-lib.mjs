import fs from 'node:fs'
import path from 'node:path'

// Shared, dependency-free helpers for the mobile QA scripts. They accept both
// the legacy in-source COPY object and the Paraglide-style m.<key>() migration
// backed by shared/i18n/messages/{fr,en,ar}.json.
export const ROOT = process.cwd()
export const LOCALES = ['fr', 'en', 'ar']

const exists = p => { try { return fs.existsSync(p) } catch { return false } }
const safeRead = p => { try { return fs.readFileSync(p, 'utf8') } catch { return '' } }
const rel = p => path.relative(ROOT, p).replace(/\\/g, '/')

export function sourceFiles(dir = path.join(ROOT, 'src'), acc = []) {
  if (!exists(dir)) return acc
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) sourceFiles(full, acc)
    else if (/\.(?:js|mjs|ts|tsx|vue)$/.test(entry.name)) acc.push(full)
  }
  return acc
}

export function readSources() {
  return sourceFiles().map(file => ({ file, name: rel(file), text: safeRead(file) }))
}

export function messageFilePath(locale) {
  const candidates = [
    path.join(ROOT, '..', 'shared', 'i18n', 'messages', `${locale}.json`),
    path.join(ROOT, 'shared', 'i18n', 'messages', `${locale}.json`),
    path.join(ROOT, '..', '..', 'shared', 'i18n', 'messages', `${locale}.json`),
    path.join(ROOT, 'i18n', 'messages', `${locale}.json`),
  ]
  if (process.env.TAJFROID_ROOT) {
    candidates.unshift(path.join(process.env.TAJFROID_ROOT, 'shared', 'i18n', 'messages', `${locale}.json`))
  }
  return candidates.find(exists) || candidates[0]
}

const placeholdersOf = value => [...new Set(
  [...String(value || '').matchAll(/\{\{?\s*([\w.-]+)\s*\}?\}/g)].map(m => m[1]),
)].sort()

export function loadI18nMessages() {
  const result = {
    locales: {}, paths: {}, flat: {}, keys: [], problems: [], present: 0,
    parity: false, mode: 'absent',
  }
  for (const locale of LOCALES) {
    const file = messageFilePath(locale)
    result.paths[locale] = file
    if (!exists(file)) {
      result.problems.push(`${locale}: missing ${rel(file)}`)
      result.flat[locale] = {}
      continue
    }
    let data
    try { data = JSON.parse(safeRead(file)) } catch (error) {
      result.problems.push(`${locale}: invalid JSON in ${rel(file)} (${error.message})`)
      result.flat[locale] = {}
      continue
    }
    result.present++
    const flat = {}
    const walk = (node, prefix) => {
      if (!node || typeof node !== 'object' || Array.isArray(node)) return
      for (const [key, value] of Object.entries(node)) {
        const full = prefix ? `${prefix}.${key}` : key
        if (value && typeof value === 'object' && !Array.isArray(value)) walk(value, full)
        else if (typeof value === 'string' && value.trim()) flat[full] = value
        else result.problems.push(`${locale}: ${full} is not a non-empty string`)
      }
    }
    walk(data, '')
    result.flat[locale] = flat
  }

  const union = new Set(LOCALES.flatMap(locale => Object.keys(result.flat[locale])))
  result.keys = [...union].sort()
  if (result.present === LOCALES.length) {
    for (const locale of LOCALES) {
      const missing = [...union].filter(key => !(key in result.flat[locale])).sort()
      if (missing.length) {
        result.problems.push(`${locale}: missing ${missing.length} key(s): ${missing.slice(0, 3).join(', ')}${missing.length > 3 ? '…' : ''}`)
      }
    }
    for (const key of union) {
      const placeholders = LOCALES.map(locale => placeholdersOf(result.flat[locale][key]).join(','))
      if (new Set(placeholders).size > 1) {
        result.problems.push(`${key}: placeholder mismatch (${placeholders.join(' | ')})`)
      }
    }
    result.parity = result.problems.length === 0
  }
  result.mode = result.parity ? 'parity' : result.present === 0 ? 'absent' : 'broken'
  result.locales = Object.fromEntries(LOCALES.map(locale => [locale, result.flat[locale]]))
  return result
}

// Paraglide exposes flattened keys (dots/dashes → underscores or camelCase),
// so compare a separator-free lowercase form on both sides.
export const normalizeKey = key => String(key).toLowerCase().replace(/[.\-_/\s]/g, '')

export function scanMessageCalls(sources = readSources(), i18n = null) {
  const calls = []
  const keys = new Set()
  const i18nImports = []
  for (const { name, text } of sources) {
    if (/from\s+['"][^'"]*(?:paraglide|i18n|messages)[^'"]*['"]/i.test(text)) i18nImports.push(name)
    const add = (key, file) => {
      calls.push({ file, key })
      keys.add(normalizeKey(key))
    }
    for (const match of text.matchAll(/\bm\.([A-Za-z_$][\w$]*)\s*\(/g)) add(match[1], name)
    for (const match of text.matchAll(/\bm\s*\[\s*['"]([^'"]+)['"]\s*\]\s*\(/g)) add(match[1], name)
    for (const match of text.matchAll(/\bm\s*\(\s*['"]([^'"]+)['"]\s*\)/g)) add(match[1], name)
  }
  const known = new Set((i18n?.keys || []).map(normalizeKey))
  const unknown = i18n?.present === LOCALES.length
    ? [...keys].filter(key => !known.has(key)).sort()
    : []
  return { calls, keys: [...keys].sort(), unknown, i18nImports }
}

export function checkJobCopy(i18n, calls) {
  const copy = safeRead(path.join(ROOT, 'src', 'lib', 'copy.js'))
  const legacy = /export\s+function\s+jobCopy\s*\(/.test(copy) && /\bsav\s*:\s*\{/.test(copy)
  const localized = i18n.mode === 'parity' && calls.keys.length > 0
  if (localized) {
    return {
      ok: true,
      detail: `${calls.keys.length} m.<key>() call(s) validated against ${i18n.keys.length} keys x 3 locales`,
    }
  }
  if (legacy) return { ok: true, detail: 'structured jobCopy(locale) / sav copy (i18n migration pending)' }
  return {
    ok: false,
    detail: i18n.mode === 'broken'
      ? `message parity broken: ${i18n.problems.slice(0, 3).join('; ')}`
      : 'expected structured jobCopy(locale)/sav copy or m.<key>() calls with fr/en/ar key parity',
  }
}

const escapeRegExp = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Storage keys are often behind a named constant (e.g. `const STORAGE_KEY =
// 'tajfroid_locale'`), so resolve identifiers before classifying them.
function storageKeys(text) {
  const constants = new Map()
  for (const match of text.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*['"]([^'"]+)['"]/g)) {
    constants.set(match[1], match[2])
  }
  const keys = []
  for (const match of text.matchAll(/(?:localStorage|sessionStorage)\s*\.\s*(?:setItem|getItem|removeItem)\s*\(\s*(?:['"]([^'"]+)['"]|([A-Za-z_$][\w$]*))/g)) {
    const key = match[1] || constants.get(match[2])
    if (key) keys.push(key)
  }
  return keys
}

export function checkLocaleQueueIsolation(sources = readSources()) {
  const checks = []
  const localeFiles = new Map()
  const localeKeys = new Set()
  for (const { name, text } of sources) {
    const keys = storageKeys(text)
    const localeStorageKey = keys.some(key => /(?:locale|lang|i18n)/i.test(key))
    if (localeStorageKey) for (const key of keys) if (/(?:locale|lang|i18n)/i.test(key)) localeKeys.add(key)

    // Paraglide's runtime may persist via setLocale() without an explicit
    // localStorage call in this file; recognize aliased imports too.
    const paraglideImport = /import\s*\{[^}]*\bsetLocale(?:\s+as\s+([A-Za-z_$][\w$]*))?[^}]*\}\s*from\s*['"][^'"]*paraglide\/runtime['"]/.exec(text)
    const paraglideSetter = paraglideImport?.[1] || (paraglideImport ? 'setLocale' : '')
    const paraglidePersistence = paraglideSetter &&
      new RegExp(`\\b${escapeRegExp(paraglideSetter)}\\s*\\(`).test(text)
    const appLocaleSetter = /\b(?:export\s+)?(?:async\s+)?function\s+setAppLocale\s*\(/.test(text)
    const persistedLocale =
      localeStorageKey || paraglidePersistence || appLocaleSetter ||
      /\b(?:localStorage|sessionStorage)\s*\.\s*(?:locale|lang)\b/i.test(text) ||
      /\buseStorage\s*\(\s*['"][^'"]*(?:locale|lang|i18n)/i.test(text) ||
      /\bpersist\s*:\s*\[?\s*['"](?:locale|lang)/i.test(text)
    if (persistedLocale && !localeFiles.has(name)) localeFiles.set(name, text)
  }

  const overlap = [...localeKeys].filter(key => /(?:mutation|queue)/i.test(key))
  checks.push({
    name: 'locale persistence uses its own storage key',
    ok: overlap.length === 0,
    detail: overlap.length
      ? `overlapping keys: ${overlap.join(', ')}`
      : ([...localeKeys].join(', ') || 'no explicit locale storage key; Paraglide runtime may own persistence'),
  })

  for (const [name, text] of localeFiles) {
    const hazards = []
    if (/\b(?:indexedDB\s*\.\s*)?deleteDatabase\s*\(/.test(text)) hazards.push('deleteDatabase')
    for (const key of storageKeys(text)) {
      if (/(?:mutation|queue)/i.test(key)) hazards.push(`clears queue storage: ${key}`)
    }
    if (/\bmutations\s*\.\s*(?:clear|remove|reset|pruneApplied)\s*\(/.test(text)) hazards.push('mutates the queue')
    checks.push({
      name: `locale persistence keeps queued mutations (${name})`,
      ok: hazards.length === 0,
      detail: hazards.join(', ') || 'no queue-clearing calls',
    })
  }
  if (!localeFiles.size) {
    checks.push({
      name: 'locale persistence keeps queued mutations',
      ok: true,
      detail: 'no locale persistence module yet; no queue interaction to regress',
    })
  }
  return checks
}

export function checkI18nBoot(i18n, sources = readSources(), calls = null) {
  const checks = []
  if (i18n.mode === 'parity') {
    const wired = !calls || calls.keys.length > 0 || calls.i18nImports.length > 0
    checks.push({
      name: 'bundled offline locale defaults',
      ok: true,
      detail: wired
        ? `${i18n.keys.length} keys in fr/en/ar (${LOCALES.map(l => rel(i18n.paths[l])).join(', ')})`
        : `${i18n.keys.length} keys in fr/en/ar ready; source still uses bundled in-source copy (m.<key>() wiring pending)`,
    })
  } else if (i18n.mode === 'absent') {
    checks.push({
      name: 'bundled offline copy defaults',
      ok: true,
      detail: 'in-source copy present; fr/en/ar message migration pending from another agent',
    })
  } else {
    checks.push({
      name: 'bundled offline locale defaults',
      ok: false,
      detail: i18n.problems.slice(0, 4).join('; '),
    })
  }

  const otaFiles = sources.filter(source => /\/api\/i18n\b/i.test(source.text))
  if (!otaFiles.length) {
    checks.push({ name: 'OTA i18n fetch is optional', ok: true, detail: 'no runtime i18n fetch present' })
    return checks
  }

  checks.push({
    name: 'OTA i18n has bundled locale fallback',
    ok: i18n.mode === 'parity',
    detail: otaFiles.map(source => source.name).join(', '),
  })
  checks.push({
    name: 'OTA i18n fetch uses ETag/If-None-Match',
    ok: sources.some(source => /(?:if-none-match|\betag\b)/i.test(source.text)),
    detail: otaFiles.map(source => source.name).join(', '),
  })

  const main = safeRead(path.join(ROOT, 'src', 'main.js'))
  const mountAt = main.indexOf('app.mount')
  const beforeMount = mountAt === -1 ? main : main.slice(0, mountAt)
  const bootLines = beforeMount.split(/[\n;]/)
  const directFetchAwait = bootLines.some(line => /\bawait\b[^;\n]*\bfetch\s*\(/i.test(line))
  const guarded = otaFiles.some(source =>
    /try\s*\{|\.catch\s*\(|catch\s*\(|navigator\.onLine|if\s*\(\s*online/.test(source.text))
  const awaitsI18n = bootLines.some(line =>
    /\bawait\b/i.test(line) &&
    /(?:fetch|ota|remote|http|i18n|messages)/i.test(line) &&
    !/(?:setLocale|applyLocale|initLocale)\s*\(/.test(line))
  const blockingAwait = directFetchAwait || (awaitsI18n && !guarded)
  checks.push({
    name: 'missing i18n network never blocks rendering',
    ok: !blockingAwait && guarded,
    detail: `bootAwait=${blockingAwait} guarded=${guarded}`,
  })
  return checks
}

export function checkRtlReadiness(i18n, sources = readSources()) {
  const checks = []
  const rtlFiles = sources.filter(source => /rtl/i.test(source.text))
  const directionBinding = rtlFiles.some(source =>
    /:\s*dir\s*=|documentElement\.dir\s*=|\.setAttribute\(\s*['"]dir|dir\s*=\s*['"][^'"]*rtl/i.test(source.text))
  checks.push({
    name: 'RTL readiness: dir="rtl" flipping',
    ok: directionBinding,
    detail: directionBinding ? rtlFiles.map(source => source.name).join(', ') : 'no locale-driven dir="rtl" binding found',
  })

  const arabicBinding = rtlFiles.some(source =>
    /['"]ar['"]/.test(source.text) && /rtl/i.test(source.text))
  checks.push({
    name: 'RTL readiness: Arabic maps to RTL',
    ok: arabicBinding,
    detail: arabicBinding ? 'ar → rtl mapping present' : 'no ar → rtl mapping found',
  })

  const logical = sources.flatMap(source =>
    [...source.text.matchAll(/\b(?:ms|me|ps|pe|start|end)-[\d.\[]|\btext-(?:start|end)\b|\b(?:border|rounded)-(?:s|e)\b/g)]
      .map(match => match[0]))
  checks.push({
    name: 'RTL readiness: logical Tailwind utilities',
    ok: logical.length >= 2,
    detail: `${logical.length} use(s)${logical.length ? `: ${[...new Set(logical)].slice(0, 8).join(' ')}` : '; expected ms-/me-/ps-/pe-/start-/end-/text-start/text-end'}`,
  })

  if (i18n.mode === 'parity') {
    checks.push({
      name: '3-locale message parity (fr/en/ar)',
      ok: true,
      detail: `${i18n.keys.length} keys identical in fr/en/ar`,
    })
  } else {
    checks.push({
      name: '3-locale message parity (fr/en/ar)',
      ok: false,
      detail: i18n.mode === 'absent'
        ? `message files not found yet (expected ${LOCALES.map(l => rel(i18n.paths[l])).join(', ')})`
        : i18n.problems.slice(0, 4).join('; '),
    })
  }
  return checks
}
