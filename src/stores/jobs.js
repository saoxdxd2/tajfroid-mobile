import { m, friendlyMessage } from '../lib/messages.js'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { apiFetch, jsonHeaders, readError } from '../lib/api'
import { useMutationStore } from './mutations'

export const JOB_STATUSES = ['open', 'assigned', 'parts_waiting', 'resolved', 'closed']

const CACHE_KEY = 'tajfroid-jobs-cache-v1'

function finiteNumber(value, fallback = null) {
  if (value === null || value === undefined || value === '') return fallback
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function normalizeItem(raw) {
  if (!raw || typeof raw !== 'object') return null
  const id = raw.id != null ? String(raw.id) : ''
  if (!id) return null
  return {
    id,
    label: String(raw.label ?? '').slice(0, 120),
    done: raw.done === true || raw.done === 1 || raw.done === '1',
    photoId: raw.photoId ? String(raw.photoId) : null,
    position: finiteNumber(raw.position, 0),
  }
}

// Old snapshots may predate SLA/GPS/signature fields. Normalize instead of
// trusting the shape so a cached row can never crash the list or detail view.
function normalizeJob(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const id = raw.id != null ? String(raw.id) : ''
  if (!id) return null
  const status = JOB_STATUSES.includes(raw.status) ? raw.status : 'open'
  return {
    id,
    jobNumber: String(raw.jobNumber ?? raw.job_number ?? id).slice(0, 64),
    customerId: raw.customerId ? String(raw.customerId) : null,
    customerName: String(raw.customerName ?? '').slice(0, 160),
    address: String(raw.address ?? '').slice(0, 300),
    latitude: finiteNumber(raw.latitude),
    longitude: finiteNumber(raw.longitude),
    equipmentSerial: String(raw.equipmentSerial ?? '').slice(0, 64),
    equipmentLabel: String(raw.equipmentLabel ?? '').slice(0, 160),
    status,
    assignee: String(raw.assignee ?? '').slice(0, 120),
    slaDueAt: finiteNumber(raw.slaDueAt),
    openedAt: finiteNumber(raw.openedAt),
    resolutionNotes: String(raw.resolutionNotes ?? '').slice(0, 1000),
    hasSignature: !!(raw.hasSignature || raw.signatureCapturedAt || raw.signatureData),
    signatureCapturedAt: finiteNumber(raw.signatureCapturedAt),
    createdAt: finiteNumber(raw.createdAt, 0),
    updatedAt: finiteNumber(raw.updatedAt, 0),
    checklist: Array.isArray(raw.checklist) ? raw.checklist.map(normalizeItem).filter(Boolean) : [],
    parts: Array.isArray(raw.parts) ? raw.parts.filter(p => p && typeof p === 'object').map(p => ({
      id: String(p.id ?? ''),
      sku: String(p.sku ?? ''),
      name: String(p.name ?? ''),
      quantity: finiteNumber(p.quantity, 0),
      source: String(p.source ?? 'van_depot'),
      consumedAt: finiteNumber(p.consumedAt),
    })).filter(p => p.id) : [],
    photos: Array.isArray(raw.photos) ? raw.photos.filter(p => p && typeof p === 'object').map(p => ({
      id: String(p.id ?? ''),
      checklistId: p.checklistId ? String(p.checklistId) : null,
      capturedAt: finiteNumber(p.capturedAt),
    })).filter(p => p.id) : [],
    vanDepot: Array.isArray(raw.vanDepot) ? raw.vanDepot.filter(p => p && typeof p === 'object').map(p => ({
      sku: String(p.sku ?? ''),
      name: String(p.name ?? ''),
      displaySku: String(p.displaySku ?? p.sku ?? ''),
      quantity: finiteNumber(p.quantity, 0),
    })).filter(p => p.sku) : [],
  }
}

// Signature pixels and photo data URLs live in the mutation queue (IndexedDB),
// not in the small localStorage job snapshot.
function slimJob(job) {
  if (!job || typeof job !== 'object') return null
  const { signatureData, signaturePreview, ...rest } = job
  return {
    ...rest,
    checklist: (job.checklist || []).map(normalizeItem).filter(Boolean),
    parts: job.parts || [],
    photos: (job.photos || []).map(p => ({ id: p.id, checklistId: p.checklistId, capturedAt: p.capturedAt })),
    vanDepot: job.vanDepot || [],
  }
}

function readCache() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}')
    const details = {}
    if (parsed.details && typeof parsed.details === 'object') {
      for (const [id, value] of Object.entries(parsed.details)) {
        const job = normalizeJob(value)
        if (job) details[id] = job
      }
    }
    return {
      jobs: Array.isArray(parsed.jobs) ? parsed.jobs.map(normalizeJob).filter(Boolean) : [],
      details,
    }
  } catch {
    return { jobs: [], details: {} }
  }
}

export const useJobsStore = defineStore('jobs', () => {
  const cached = readCache()
  const jobs = ref(cached.jobs)
  const details = ref(cached.details)
  const current = ref(null)
  const loading = ref(false)
  const error = ref('')
  const mutations = useMutationStore()

  function persist() {
    try {
      const detailMap = {}
      for (const [id, value] of Object.entries(details.value)) {
        const slim = slimJob(value)
        if (slim) detailMap[id] = slim
      }
      localStorage.setItem(CACHE_KEY, JSON.stringify({
        jobs: jobs.value.map(slimJob).filter(Boolean),
        details: detailMap,
      }))
    } catch {
      // A full/quota-limited localStorage must never block a queued edit.
    }
  }

  function applyPatch(id, patch) {
    jobs.value = jobs.value.map(j => (j.id === id ? { ...j, ...patch } : j))
    const base = details.value[id] || jobs.value.find(j => j.id === id) || {}
    details.value = { ...details.value, [id]: { ...base, ...patch, id } }
    if (current.value?.id === id) current.value = { ...current.value, ...patch }
    persist()
  }

  function applyChecklistPatch(id, checklist, token = {}) {
    const patch = {
      checklist: checklist.map(normalizeItem).filter(Boolean),
      updatedAt: token.updatedAt ?? Math.floor(Date.now() / 1000),
    }
    jobs.value = jobs.value.map(j => (j.id === id ? { ...j, ...patch } : j))
    const base = details.value[id] || {}
    details.value = { ...details.value, [id]: { ...base, ...patch, id } }
    if (current.value?.id === id) current.value = { ...current.value, ...patch }
    persist()
  }

  function baseFor(id) {
    return details.value[id]?.updatedAt || jobs.value.find(j => j.id === id)?.updatedAt || null
  }

  // The relay returns the fresh row after a successful PUT. Adopt its token so
  // a second online edit does not replay the old base and report a false 409.
  async function serverToken(res) {
    const data = await res.json().catch(() => null)
    const updatedAt = finiteNumber(data?.updatedAt, null)
    return updatedAt === null ? {} : { updatedAt }
  }

  async function fetchJobs() {
    loading.value = true
    error.value = ''
    try {
      const res = await apiFetch('/api/jobs')
      if (!res.ok) throw new Error(await readError(res, m.mobile_error_fetch({ resource: m.mobile_resource_jobs() })))
      const data = await res.json().catch(() => ({}))
      const remote = Array.isArray(data.jobs) ? data.jobs.map(normalizeJob).filter(Boolean) : []
      // Keep optimistic local edits for rows that are still queued for sync.
      jobs.value = remote.map(j => {
        const local = jobs.value.find(x => x.id === j.id)
        return local ? { ...j, status: local.status, hasSignature: j.hasSignature || local.hasSignature } : j
      })
      persist()
    } catch (e) {
      error.value = friendlyMessage(e)
      // A cached job list stays visible while offline or before pairing.
    } finally {
      loading.value = false
    }
    return jobs.value
  }

  async function fetchJob(id) {
    loading.value = true
    error.value = ''
    try {
      const res = await apiFetch(`/api/jobs/manage?id=${encodeURIComponent(id)}`)
      if (!res.ok) throw new Error(await readError(res, m.mobile_error_fetch({ resource: m.mobile_resource_job() })))
      const remote = normalizeJob(await res.json().catch(() => null))
      if (remote) {
        const local = details.value[id] || {}
        current.value = {
          ...remote,
          hasSignature: remote.hasSignature || local.hasSignature,
          signaturePreview: local.signaturePreview || null,
          checklist: remote.checklist.length ? remote.checklist : (local.checklist || []),
          parts: remote.parts.length ? remote.parts : (local.parts || []),
          vanDepot: remote.vanDepot.length ? remote.vanDepot : (local.vanDepot || []),
        }
        details.value = { ...details.value, [id]: current.value }
        persist()
      }
    } catch (e) {
      error.value = friendlyMessage(e)
      current.value = details.value[id] || null
    } finally {
      loading.value = false
    }
    return current.value
  }

  async function setStatus(id, status) {
    if (!JOB_STATUSES.includes(status)) throw new Error(m.mobile_jobs_errors_invalid_status())
    const clientId = crypto.randomUUID()
    const key = `job:${clientId}`
    const path = `/api/jobs/manage?id=${encodeURIComponent(id)}`
    const baseUpdatedAt = baseFor(id)
    const body = { id: clientId, status, baseUpdatedAt }
    try {
      if (!navigator.onLine) throw new TypeError('offline')
      const res = await apiFetch(path, { method: 'PUT', headers: jsonHeaders(), body: JSON.stringify(body) })
      if (res.status === 409) await mutations.conflictFromResponse(res, {
        method: 'PUT', path, body, entity: 'job', entityId: id,
        baseUpdatedAt, fallback: 'Conflict', idempotencyKey: key,
      })
      if (!res.ok) throw new Error(await readError(res, m.mobile_error_update({ resource: m.mobile_resource_job() })))
      applyPatch(id, { status, ...await serverToken(res) })
      return { ok: true }
    } catch (e) {
      if (e.conflict) throw e
      if (!navigator.onLine || e instanceof TypeError) {
        applyPatch(id, { status })
        await mutations.enqueue({
          method: 'PUT', path, body, entity: 'job', entityId: id,
          baseUpdatedAt, idempotencyKey: key,
        })
        return { queued: true }
      }
      throw e
    }
  }

  async function setChecklist(id, checklist) {
    const items = checklist.map(normalizeItem).filter(Boolean)
    const clientId = crypto.randomUUID()
    const key = `job:${clientId}`
    const path = `/api/jobs/manage?id=${encodeURIComponent(id)}`
    const baseUpdatedAt = baseFor(id)
    const body = { id: clientId, checklist: items, baseUpdatedAt }
    try {
      if (!navigator.onLine) throw new TypeError('offline')
      const res = await apiFetch(path, { method: 'PUT', headers: jsonHeaders(), body: JSON.stringify(body) })
      if (res.status === 409) await mutations.conflictFromResponse(res, {
        method: 'PUT', path, body, entity: 'job', entityId: id,
        baseUpdatedAt, fallback: 'Conflict', idempotencyKey: key,
      })
      if (!res.ok) throw new Error(await readError(res, m.mobile_error_update({ resource: m.mobile_resource_checklist() })))
      applyChecklistPatch(id, items, await serverToken(res))
      return { ok: true }
    } catch (e) {
      if (e.conflict) throw e
      if (!navigator.onLine || e instanceof TypeError) {
        applyChecklistPatch(id, items)
        await mutations.enqueue({
          method: 'PUT', path, body, entity: 'job', entityId: id,
          baseUpdatedAt, idempotencyKey: key,
        })
        return { queued: true }
      }
      throw e
    }
  }

  async function saveSignature(id, dataUrl, capturedAt) {
    const clientId = crypto.randomUUID()
    const key = `job:${clientId}`
    const path = `/api/jobs/manage?id=${encodeURIComponent(id)}`
    const baseUpdatedAt = baseFor(id)
    const body = { id: clientId, signatureData: dataUrl, signatureCapturedAt: capturedAt, baseUpdatedAt }
    try {
      if (!navigator.onLine) throw new TypeError('offline')
      const res = await apiFetch(path, { method: 'PUT', headers: jsonHeaders(), body: JSON.stringify(body) })
      if (res.status === 409) await mutations.conflictFromResponse(res, {
        method: 'PUT', path, body, entity: 'job', entityId: id,
        baseUpdatedAt, fallback: 'Conflict', idempotencyKey: key,
      })
      if (!res.ok) throw new Error(await readError(res, m.mobile_error_update({ resource: m.mobile_resource_signature() })))
      applyPatch(id, {
        hasSignature: true, signatureCapturedAt: capturedAt, signaturePreview: dataUrl,
        ...await serverToken(res),
      })
      return { ok: true }
    } catch (e) {
      if (e.conflict) throw e
      if (!navigator.onLine || e instanceof TypeError) {
        applyPatch(id, { hasSignature: true, signatureCapturedAt: capturedAt, signaturePreview: dataUrl })
        await mutations.enqueue({
          method: 'PUT', path, body, entity: 'job', entityId: id,
          baseUpdatedAt, idempotencyKey: key,
        })
        return { queued: true }
      }
      throw e
    }
  }

  function markPhoto(jobId, checklistId, photoId, capturedAt) {
    const base = details.value[jobId] || {}
    const checklist = (base.checklist || []).map(item =>
      item.id === checklistId ? { ...item, photoId } : item)
    const photos = [...(base.photos || []), { id: photoId, checklistId: checklistId || null, capturedAt }]
    details.value = { ...details.value, [jobId]: { ...base, checklist, photos } }
    applyChecklistPatch(jobId, checklist)
    if (current.value?.id === jobId) current.value = { ...current.value, checklist, photos }
    persist()
  }

  async function addPhoto({ jobId, checklistId, dataUrl, capturedAt }) {
    const clientId = crypto.randomUUID()
    const body = {
      id: clientId, clientId, jobId, checklistId: checklistId || null,
      dataUrl, capturedAt, contentType: String(dataUrl || '').slice(0, 30),
    }
    try {
      if (!navigator.onLine) throw new TypeError('offline')
      const res = await apiFetch('/api/jobs/photos', {
        method: 'POST', headers: jsonHeaders(), body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error(await readError(res, m.mobile_error_update({ resource: m.mobile_resource_photo() })))
      markPhoto(jobId, checklistId, clientId, capturedAt)
      return { ok: true }
    } catch (e) {
      if (!navigator.onLine || e instanceof TypeError) {
        markPhoto(jobId, checklistId, clientId, capturedAt)
        await mutations.enqueue({
          method: 'POST', path: '/api/jobs/photos', body,
          entity: 'job_photo', entityId: clientId, idempotencyKey: `job-photo:${clientId}`,
        })
        return { queued: true }
      }
      throw e
    }
  }

  function markPart(jobId, part, clientId) {
    const entry = {
      id: clientId, sku: part.sku, name: part.name || '',
      quantity: part.quantity, source: 'van_depot',
      consumedAt: Math.floor(Date.now() / 1000),
    }
    const base = details.value[jobId] || {}
    const parts = [...(base.parts || []), entry]
    details.value = { ...details.value, [jobId]: { ...base, parts } }
    if (current.value?.id === jobId) current.value = { ...current.value, parts }
    persist()
  }

  async function consumePart({ jobId, sku, quantity, name }) {
    const clientId = crypto.randomUUID()
    const body = {
      id: clientId, clientId, jobId, sku, quantity,
      source: 'van_depot', name: name || '',
    }
    try {
      if (!navigator.onLine) throw new TypeError('offline')
      const res = await apiFetch('/api/jobs/parts', {
        method: 'POST', headers: jsonHeaders(), body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error(await readError(res, m.mobile_error_update({ resource: m.mobile_resource_part() })))
      markPart(jobId, body, clientId)
      return { ok: true }
    } catch (e) {
      if (!navigator.onLine || e instanceof TypeError) {
        markPart(jobId, body, clientId)
        await mutations.enqueue({
          method: 'POST', path: '/api/jobs/parts', body,
          entity: 'job_part', entityId: clientId, idempotencyKey: `job-part:${clientId}`,
        })
        return { queued: true }
      }
      throw e
    }
  }

  return {
    jobs, details, current, loading, error,
    fetchJobs, fetchJob, setStatus, setChecklist, saveSignature, addPhoto, consumePart,
  }
})
