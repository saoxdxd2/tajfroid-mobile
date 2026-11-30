import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { loadI18nMessages, readSources, scanMessageCalls, checkI18nBoot } from './i18n-qa-lib.mjs'

// Invoke Vite directly: `npm run build` spends 0.5-0.8s in npm startup before
// Vite even loads. This guard measures the build that actually ships and makes
// sure the shipped bundle still contains bundled (not network-only) locales.
const root = process.cwd()
const vite = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')
const runs = 5
// Headroom for the i18n message-generation step; still tight enough to catch a
// gross build regression. The budget was raised from 3000ms to 4000ms when the
// shared catalog grew from 1081 to 1294 keys and 507 message call sites. The
// gate uses the median so one loaded run cannot fail the check, while max stays
// visible in the output.
const limitMs = 4000
const timings = []

const i18n = loadI18nMessages()
const sources = readSources()
const calls = scanMessageCalls(sources, i18n)
const preflight = checkI18nBoot(i18n, sources, calls)
for (const c of preflight) {
  console.log(`  ${c.ok ? 'ok  ' : 'FAIL'} ${c.name}${c.detail ? ` — ${c.detail}` : ''}`)
}
if (preflight.some(c => !c.ok)) {
  console.error('FAIL: i18n/OTA preflight checks failed')
  process.exit(1)
}

for (let i = 0; i < runs; i++) {
  const start = performance.now()
  const res = spawnSync(process.execPath, [vite, 'build'], { cwd: root, encoding: 'utf8' })
  const ms = performance.now() - start
  if (res.status !== 0) {
    console.error(res.stdout || '')
    console.error(res.stderr || '')
    process.exit(1)
  }
  const msMatch = res.stdout.match(/built in ([\d.]+)ms/)
  const sMatch = res.stdout.match(/built in ([\d.]+)s/)
  const built = msMatch ? msMatch[1] : sMatch ? String(Number(sMatch[1]) * 1000) : '?'
  timings.push(ms)
  console.log(`run ${i + 1}: ${ms.toFixed(1)}ms wall, ${built}ms vite`)
}

// Only enforce bundled Arabic output once the source actually consumes the
// locale messages; until then the legacy in-source copy is the offline default.
if (i18n.mode === 'parity' && (calls.keys.length > 0 || calls.i18nImports.length > 0)) {
  const assetsDir = path.join(root, 'dist', 'assets')
  const builtJs = fs.existsSync(assetsDir)
    ? fs.readdirSync(assetsDir).filter(file => file.endsWith('.js'))
      .map(file => fs.readFileSync(path.join(assetsDir, file), 'utf8')).join('\n')
    : ''
  const arabicChars = (builtJs.match(/[\u0600-\u06FF]/g) || []).length
  if (!arabicChars) {
    console.error('FAIL: built assets contain no Arabic messages; locale defaults are not bundled')
    process.exit(1)
  }
  console.log(`  ok   built assets include bundled Arabic messages (${arabicChars} chars)`)
} else {
  console.log('  note locale messages not wired into source yet; checking legacy in-source copy build')
}

const sorted = [...timings].sort((a, b) => a - b)
console.log(`min=${sorted[0].toFixed(1)}ms median=${sorted[Math.floor(runs / 2)].toFixed(1)}ms max=${sorted[runs - 1].toFixed(1)}ms limit=${limitMs}ms`)
if (sorted[Math.floor(runs / 2)] > limitMs) {
  console.error(`FAIL: median build exceeded ${limitMs}ms`)
  process.exit(1)
}
