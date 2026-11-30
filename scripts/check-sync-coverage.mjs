import fs from 'node:fs'
import path from 'node:path'
import {
  loadI18nMessages, readSources, scanMessageCalls, checkJobCopy, checkLocaleQueueIsolation,
} from './i18n-qa-lib.mjs'

const root = process.cwd()
const read = p => fs.readFileSync(path.join(root, p), 'utf8')
const failures = []
const checks = []
const check = (name, ok, detail = '') => (ok ? checks : failures).push(`${name}${detail ? ` — ${detail}` : ''}`)

// 1. Server-side optimistic concurrency on every manage/stateful handler.
const stateful = [
  ...fs.readdirSync(path.join(root, 'handlers')).filter(d => d.endsWith('-manage')),
  'invoices-items', 'purchases-items', 'stock',
]
for (const dir of stateful) {
  const s = read(`handlers/${dir}/index.go`)
  check(`${dir}: base token`, /baseUpdatedAt|baseCatalogVersion|baseStock|baseRevokedAt/i.test(s))
  check(`${dir}: 409 response`, /StatusConflict|WriteConflict|writeConflict/.test(s))
}

// 2. Create endpoints must be replay-safe (client id or natural sku key).
const creates = ['brands', 'categories', 'checks', 'customers', 'expenses', 'invoices', 'jobs-parts', 'jobs-photos', 'payments', 'products', 'purchases', 'suppliers']
for (const dir of creates) {
  const s = read(`handlers/${dir}/index.go`)
  check(`${dir}: idempotent create`, /body\.ID\s*!=\s*""|WHERE sku=\?/.test(s))
}

// 3. Every phone mutation action must be queued offline; every update/delete
// must also resolve 409s. Pairing and scan upload are separate auth/blob flows.
const entityStores = ['customers', 'finance', 'inventory', 'jobs', 'purchases', 'sales', 'suppliers']
for (const name of entityStores) {
  const s = read(`src/stores/${name}.js`)
  const actions = [...s.matchAll(/async function\s+(\w+)\s*\([^)]*\)\s*\{([\s\S]*?)(?=\n  (?:async )?function |\n  return \{)/g)]
  for (const [, action, body] of actions) {
    const methods = [...new Set([...body.matchAll(/method:\s*'(POST|PUT|DELETE)'/g)].map(m => m[1]))]
    if (!methods.length) continue
    check(`${name}.${action}: offline queue`, /enqueue\(/.test(body))
    if (methods.some(m => m === 'PUT' || m === 'DELETE')) {
      check(`${name}.${action}: conflict handling`, /conflictFromResponse|recordConflict/.test(body))
    }
  }
}

// 4. Queue core invariants.
const mutations = read('src/stores/mutations.js')
for (const token of ['seq:', 'idempotencyKey', 'serverId', 'applied', 'pruneApplied', 'conflictFromResponse', 'statusCounts']) {
  check(`mutations.js: ${token}`, mutations.includes(token))
}

// 5. Device revoke is a first-class conflicted mutation with a mergeable read.
const account = read('src/views/AccountView.vue')
check('AccountView: revoke base token', account.includes('baseRevokedAt'))
check('AccountView: revoke conflict handling', account.includes('conflictFromResponse'))
const status = read('src/components/MutationStatus.vue')
check('MutationStatus: device read path', status.includes('/api/devices/manage?id='))
check('MutationStatus: hides applied rows', status.includes("i.status !== 'applied'"))

// 6. Performance invariants: keep the lazy crypto chunk and pooled, batched
// relay path from regressing during future byte/feature work.
const queue = read('src/stores/queue.js')
check('queue: sodium lazy import',
  /await import\(['"]libsodium-wrappers['"]\)/.test(queue) &&
  !/from\s+['"]libsodium-wrappers['"]/.test(queue))
const turso = read('lib/turso.go')
check('turso: pooled keep-alive client', /DisableKeepAlives = false/.test(turso) && /sync\.Map/.test(turso))
check('turso: no blind write retry', /Never replay writes/.test(turso))
check('turso: batch pipeline helper', turso.includes('ExecuteBatch'))
const auth = read('lib/auth.go')
check('auth: request-scoped identity', auth.includes('WithIdentity'))
const router = read('api/router/index.go')
check('router: single auth lookup per request', router.includes('lib.WithIdentity'))
check('router: request id and structured logs', /lib\.RequestID\(r\)/.test(router) && /lib\.WriteRequestLog/.test(router))
check('router: opt-in latency metrics', /OBSERVABILITY_METRICS/.test(router) && /lib\.DefaultMetrics\.Record/.test(router))
check('router: job card routes',
  ['case "jobs":', 'case "jobs/manage":', 'case "jobs/photos":', 'case "jobs/parts":']
    .every(route => router.includes(route)))

// 7. Technician job cards: pipeline, safe nullable reads and structured copy.
const jobStore = read('src/stores/jobs.js')
check('jobs: five-state pipeline',
  ['open', 'assigned', 'parts_waiting', 'resolved', 'closed'].every(s => jobStore.includes(`'${s}'`)))
const jobsHandler = read('handlers/jobs/index.go')
check('jobs: COALESCE-safe nullable reads', (jobsHandler.match(/COALESCE\(/g) || []).length >= 10)
const jobSchema = read('schema.sql')
check('jobs: schema tables',
  ['CREATE TABLE IF NOT EXISTS jobs', 'job_checklist', 'job_photos', 'job_parts', 'job_mutations']
    .every(token => jobSchema.includes(token)))

// Structured copy is accepted either as the legacy jobCopy()/sav object or as
// Paraglide m.<key>() calls backed by fr/en/ar message files. English literals
// and a mandatory COPY object are no longer assumed.
const i18n = loadI18nMessages()
const sources = readSources()
const calls = scanMessageCalls(sources, i18n)
const jobCopy = checkJobCopy(i18n, calls)
check('copy: structured job copy or localized messages', jobCopy.ok, jobCopy.detail)
check('i18n: message calls resolve in every locale', calls.unknown.length === 0,
  i18n.mode === 'absent'
    ? `${calls.keys.length} call(s); message files pending from another agent`
    : `${calls.keys.length} call(s), ${i18n.keys.length} keys x 3 locales` +
      (calls.unknown.length ? `; unresolved: ${calls.unknown.slice(0, 5).join(', ')}` : ''))

// A locale change must never clear, replace or replay the offline mutation
// queue; persistence has to live under its own storage key.
for (const isolation of checkLocaleQueueIsolation(sources)) {
  check(isolation.name, isolation.ok, isolation.detail)
}

const health = read('handlers/health/index.go')
check('health: auth index checks', health.includes('idx_devices_token_hash') && health.includes('idx_agent_tokens_token_hash'))
const catalog = read('handlers/agent/catalog/index.go')
check('catalog: one-round-trip rebuild', catalog.includes('ExecuteBatch'))

console.log(`PASS ${checks.length}`)
for (const c of checks) console.log(`  ok   ${c}`)
if (failures.length) {
  console.log(`\nFAIL ${failures.length}`)
  for (const f of failures) console.log(`  FAIL ${f}`)
  process.exit(1)
}
