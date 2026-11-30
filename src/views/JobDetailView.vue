<template>
  <div class="space-y-3">
    <div class="topbar">
      <button type="button" @click="$router.push('/jobs')">← {{ m.mobile_jobs_title() }}</button>
      <button type="button" @click="load" :disabled="busy">{{ m.mobile_refresh() }}</button>
    </div>

    <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    <p v-if="msg" class="error" role="alert">{{ msg }}</p>
    <p v-if="store.loading && !job" class="text-sm text-slate-500 text-center py-4">{{ m.mobile_jobs_loading() }}</p>

    <template v-if="job">
      <article class="card">
        <div class="header-row">
          <h1 class="m-0">{{ job.jobNumber }}</h1>
          <span class="job-badge" :class="'job-' + job.status">
            <span aria-hidden="true">{{ statusIcon(job.status) }}</span>
            {{ jobStatusLabel(job.status) }}
          </span>
        </div>
        <p class="muted">{{ job.customerName || m.mobile_jobs_unknown_client() }}</p>
        <p class="muted">{{ job.address || m.mobile_jobs_unknown_address() }}</p>
        <p v-if="hasGps" class="muted">{{ m.mobile_jobs_gps() }} {{ job.latitude.toFixed(5) }}, {{ job.longitude.toFixed(5) }}</p>
        <p v-if="job.slaDueAt" class="muted">{{ slaLabel }}</p>
        <div class="facts">
          <div><span>{{ m.mobile_jobs_equipment() }}</span><strong>{{ job.equipmentLabel || m.mobile_jobs_unknown_serial() }}</strong></div>
          <div><span>{{ m.mobile_jobs_serial() }}</span><strong class="font-mono">{{ job.equipmentSerial || m.mobile_jobs_unknown_serial() }}</strong></div>
        </div>
      </article>

      <section class="card" :aria-label="m.mobile_jobs_status_label()">
        <h3 class="mt-0">{{ m.mobile_jobs_status_label() }}</h3>
        <ol class="pipeline">
          <li
            v-for="status in statuses"
            :key="status"
            :class="{ current: job.status === status, done: statusIndex(status) < statusIndex(job.status) }"
            :aria-current="job.status === status ? 'step' : undefined"
          >
            <span aria-hidden="true">{{ statusIcon(status) }}</span>
            {{ jobStatusLabel(status) }}
          </li>
        </ol>
        <button
          v-if="nextStatus"
          type="button"
          @click="advance"
          :disabled="busy"
          class="primary"
        >
          {{ jobNextLabel(nextStatus) }}
        </button>
      </section>

      <section class="card">
        <h3 class="mt-0">{{ m.mobile_jobs_checklist() }}</h3>
        <ul v-if="checklist.length" class="line-list">
          <li v-for="item in checklist" :key="item.id" class="line">
            <div class="line-main">
              <label class="step-label">
                <input type="checkbox" :checked="item.done" :disabled="busy" @change="toggleStep(item, $event)" />
                <span :class="{ done: item.done }">{{ item.label }}</span>
              </label>
              <span v-if="item.photoId" class="photo-flag">📷 {{ m.mobile_jobs_photo_attached() }}</span>
            </div>
            <label class="photo-label" :for="'photo-' + item.id">
              {{ m.mobile_jobs_photo() }}
              <input
                :id="'photo-' + item.id"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                class="sr-only"
                :disabled="busy"
                @change="onPhoto($event, item.id)"
              />
            </label>
          </li>
        </ul>
        <p v-else class="muted">{{ m.mobile_jobs_checklist_empty() }}</p>
        <div class="inline-form">
          <label for="new-step" class="muted">{{ m.mobile_jobs_step_label() }}</label>
          <input
            id="new-step"
            v-model="newStep"
            type="text"
            maxlength="120"
            :placeholder="m.mobile_jobs_step_placeholder()"
            :disabled="busy"
          />
          <button type="button" @click="addStep" :disabled="busy">{{ m.mobile_jobs_add_step() }}</button>
        </div>
      </section>

      <section class="card">
        <h3 class="mt-0">{{ m.mobile_jobs_parts() }}</h3>
        <ul v-if="job.parts.length" class="line-list">
          <li v-for="part in job.parts" :key="part.id" class="line">
            <div class="line-main">
              <strong>{{ part.name || part.sku }}</strong>
              <span>{{ part.quantity }}</span>
            </div>
            <div class="line-meta muted">
              <span class="font-mono">{{ part.sku }}</span>
              <span>{{ part.source }}</span>
            </div>
          </li>
        </ul>
        <p v-else class="muted">{{ m.mobile_jobs_no_parts() }}</p>
        <div class="inline-form">
          <label for="part-sku" class="muted">{{ m.mobile_jobs_part_sku() }}</label>
          <select id="part-sku" v-model="partForm.sku" :disabled="busy">
            <option value="">{{ m.mobile_jobs_select_part() }}</option>
            <option v-for="p in availableParts" :key="p.sku" :value="p.sku">{{ p.displaySku || p.sku }} — {{ p.name }}</option>
          </select>
          <label for="part-qty" class="muted">{{ m.mobile_jobs_quantity() }}</label>
          <input id="part-qty" v-model="partForm.quantity" type="text" inputmode="numeric" maxlength="4" :disabled="busy" />
          <button type="button" @click="consume" :disabled="busy">{{ m.mobile_jobs_consume_part() }}</button>
        </div>
      </section>

      <section class="card">
        <h3 class="mt-0">{{ m.mobile_jobs_signature() }}</h3>
        <p class="muted">{{ m.mobile_jobs_signature_help() }}</p>
        <label for="signer-name" class="muted">{{ m.mobile_jobs_signer_name() }}</label>
        <input id="signer-name" v-model="signerName" type="text" maxlength="120" autocomplete="name" :disabled="busy" />
        <canvas
          ref="signatureCanvas"
          class="signature-pad"
          role="img"
          :aria-label="m.mobile_jobs_signature_pad()"
          @pointerdown.prevent="startStroke"
          @pointermove.prevent="moveStroke"
          @pointerup.prevent="endStroke"
          @pointercancel.prevent="endStroke"
          @pointerleave="endStroke"
        ></canvas>
        <p v-if="job.hasSignature" class="ok" role="status">✓ {{ m.mobile_jobs_saved_signature() }}</p>
        <div class="actions">
          <button type="button" @click="clearPad" :disabled="busy">{{ m.mobile_jobs_clear_signature() }}</button>
          <button type="button" @click="saveSignature" :disabled="busy" class="primary">{{ m.mobile_jobs_save_signature() }}</button>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useJobsStore, JOB_STATUSES } from '../stores/jobs'
import { useInventoryStore } from '../stores/inventory'
import { parseSafeStock, validateJobText } from '../lib/validation'
import { m, friendlyMessage, formatDuration, jobStatusLabel, jobNextLabel } from '../lib/messages.js'

const route = useRoute()
const store = useJobsStore()
const inventory = useInventoryStore()

const job = computed(() => store.current)
const statuses = JOB_STATUSES
const checklist = ref([])
const newStep = ref('')
const partForm = ref({ sku: '', quantity: 1 })
const signerName = ref('')
const msg = ref('')
const notice = ref('')
const busy = ref(false)
const hasInk = ref(false)
const drawing = ref(false)
const signatureCanvas = ref(null)
const now = ref(Date.now())

const availableParts = computed(() => {
  // The job detail already carries the van depot snapshot; fall back to the
  // full catalog (with stock) when an older relay has not sent that block.
  const depot = job.value?.vanDepot || []
  if (depot.length) return depot
  return inventory.products.filter(p => p.active && Number(p.stock) > 0)
})
const hasGps = computed(() => Number.isFinite(job.value?.latitude) && Number.isFinite(job.value?.longitude))
const statusIndex = status => statuses.indexOf(status)
const nextStatus = computed(() => {
  const index = statusIndex(job.value?.status)
  return index >= 0 && index < statuses.length - 1 ? statuses[index + 1] : null
})
const slaLabel = computed(() => {
  if (!job.value?.slaDueAt) return m.mobile_jobs_sla_none()
  const minutes = Math.round((job.value.slaDueAt * 1000 - now.value) / 60000)
  return minutes < 0 ? m.mobile_jobs_sla_overdue_by({ duration: formatDuration(-minutes) }) : m.mobile_jobs_sla_due_in({ duration: formatDuration(minutes) })
})

function statusIcon(status) {
  return { open: '○', assigned: '●', parts_waiting: '◐', resolved: '✓', closed: '■' }[status] || '○'
}

function defaultChecklist() {
  return ['Contrôle de sécurité', 'Diagnostic', 'Réparation', 'Test de fonctionnement'].map((label, i) => ({
    id: `default-${i + 1}`, label, done: false, photoId: null, position: i,
  }))
}

async function load() {
  await Promise.all([store.fetchJob(route.params.id), inventory.fetchProducts().catch(() => {})])
  const items = job.value?.checklist || []
  checklist.value = items.length ? items.map(x => ({ ...x })) : defaultChecklist()
  await nextTick()
  setupCanvas()
}

// One lock for every mutation on this screen: a second tap cannot queue the
// same status change, part consumption or signature twice.
async function withBusy(task) {
  if (busy.value) return
  busy.value = true
  try {
    await task()
  } finally {
    busy.value = false
  }
}

function setupCanvas() {
  const canvas = signatureCanvas.value
  if (!canvas) return
  const rect = canvas.getBoundingClientRect()
  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.max(1, Math.round((rect.width || 320) * dpr))
  canvas.height = Math.max(1, Math.round((rect.height || 160) * dpr))
  const ctx = canvas.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.lineWidth = 2.2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#0b1c36'
}

function point(event) {
  const rect = signatureCanvas.value.getBoundingClientRect()
  return { x: event.clientX - rect.left, y: event.clientY - rect.top }
}

function startStroke(event) {
  if (busy.value || !signatureCanvas.value) return
  const canvas = signatureCanvas.value
  drawing.value = true
  hasInk.value = true
  canvas.setPointerCapture?.(event.pointerId)
  const ctx = canvas.getContext('2d')
  const p = point(event)
  ctx.beginPath()
  ctx.moveTo(p.x, p.y)
  ctx.lineTo(p.x + 0.01, p.y + 0.01)
  ctx.stroke()
}

function moveStroke(event) {
  if (!drawing.value || !signatureCanvas.value) return
  const ctx = signatureCanvas.value.getContext('2d')
  const p = point(event)
  ctx.lineTo(p.x, p.y)
  ctx.stroke()
}

function endStroke(event) {
  if (!drawing.value) return
  drawing.value = false
  const canvas = signatureCanvas.value
  if (canvas && event?.pointerId != null) canvas.releasePointerCapture?.(event.pointerId)
  canvas?.getContext('2d').closePath()
}

function clearPad() {
  const canvas = signatureCanvas.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.restore()
  hasInk.value = false
}

async function saveSignature() {
  if (busy.value || !job.value) return
  msg.value = ''
  notice.value = ''
  const signature = hasInk.value
    ? signatureCanvas.value.toDataURL('image/png')
    : (validateJobText(signerName.value, { field: m.mobile_field_signer(), max: 120 }).ok
        ? `typed:${validateJobText(signerName.value, { field: m.mobile_field_signer(), max: 120 }).value}`
        : null)
  if (!signature) {
    msg.value = m.mobile_jobs_errors_signature_missing()
    return
  }
  await withBusy(async () => {
    try {
      const result = await store.saveSignature(job.value.id, signature, Math.floor(Date.now() / 1000))
      notice.value = result?.queued ? m.mobile_saved_offline() : m.mobile_jobs_saved_signature()
      signerName.value = ''
    } catch (e) {
      msg.value = friendlyMessage(e)
    }
  })
}

async function advance() {
  if (busy.value || !nextStatus.value || !job.value) return
  msg.value = ''
  notice.value = ''
  if (nextStatus.value === 'resolved' && !job.value.hasSignature) {
    msg.value = m.mobile_jobs_errors_signature_required()
    return
  }
  await withBusy(async () => {
    try {
      const result = await store.setStatus(job.value.id, nextStatus.value)
      notice.value = result?.queued ? m.mobile_saved_offline() : ''
    } catch (e) {
      msg.value = e.conflict ? m.mobile_conflict() : friendlyMessage(e)
    }
  })
}

async function toggleStep(item, event) {
  const done = event.target.checked
  checklist.value = checklist.value.map(x => (x.id === item.id ? { ...x, done } : x))
  await withBusy(async () => {
    try {
      await store.setChecklist(job.value.id, checklist.value)
      notice.value = ''
    } catch (e) {
      checklist.value = checklist.value.map(x => (x.id === item.id ? { ...x, done: !done } : x))
      msg.value = friendlyMessage(e)
    }
  })
}

async function addStep() {
  if (busy.value || !job.value) return
  const valid = validateJobText(newStep.value, { field: m.mobile_field_step(), max: 120 })
  if (!valid.ok) {
    msg.value = m.mobile_jobs_errors_invalid_step()
    return
  }
  const next = [...checklist.value, {
    id: crypto.randomUUID(), label: valid.value, done: false,
    photoId: null, position: checklist.value.length,
  }]
  await withBusy(async () => {
    try {
      await store.setChecklist(job.value.id, next)
      checklist.value = next
      newStep.value = ''
      msg.value = ''
    } catch (e) {
      msg.value = friendlyMessage(e)
    }
  })
}

function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error(m.mobile_jobs_errors_photo_failed()))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error(m.mobile_jobs_errors_photo_failed()))
      img.onload = () => {
        const max = 1200
        const scale = Math.min(1, max / Math.max(img.width || 1, img.height || 1))
        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round((img.width || 1) * scale))
        canvas.height = Math.max(1, Math.round((img.height || 1) * scale))
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.72))
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

async function onPhoto(event, checklistId) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file || !job.value) return
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 15 * 1024 * 1024) {
    msg.value = m.mobile_jobs_errors_invalid_photo()
    return
  }
  await withBusy(async () => {
    try {
      const dataUrl = await shrinkImage(file)
      const result = await store.addPhoto({
        jobId: job.value.id, checklistId, dataUrl,
        capturedAt: Math.floor(Date.now() / 1000),
      })
      notice.value = result?.queued ? m.mobile_jobs_photo_queued() : ''
      msg.value = ''
    } catch (e) {
      msg.value = friendlyMessage(e)
    }
  })
}

async function consume() {
  if (busy.value || !job.value) return
  msg.value = ''
  try {
    const sku = validateJobText(partForm.sku, { field: m.mobile_field_part(), max: 64 })
    if (!sku.ok || !availableParts.value.some(p => p.sku === sku.value)) {
      msg.value = m.mobile_jobs_errors_invalid_part()
      return
    }
    const quantity = parseSafeStock(partForm.quantity, { field: m.mobile_field_quantity(), min: 1, max: 1000, required: true })
    const product = availableParts.value.find(p => p.sku === sku.value)
    await withBusy(async () => {
      try {
        const result = await store.consumePart({
          jobId: job.value.id, sku: sku.value, quantity, name: product?.name || '',
        })
        notice.value = result?.queued ? m.mobile_saved_offline() : ''
        partForm.value = { sku: '', quantity: 1 }
        msg.value = ''
      } catch (e) {
        msg.value = friendlyMessage(e)
      }
    })
  } catch {
    msg.value = m.mobile_jobs_errors_invalid_quantity()
  }
}

onMounted(load)
watch(() => job.value?.id, () => nextTick(setupCanvas))
</script>

<style scoped>
.topbar { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 12px; }
.topbar button:disabled, button:disabled { opacity: 0.5; }
.card { border: 1px solid #ddd; border-radius: 10px; padding: 14px; margin-bottom: 14px; background: #fff; }
.header-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.header-row h1 { font-size: 1.25em; }
.facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 12px; }
.facts div { background: #f5f5f5; border-radius: 8px; padding: 8px; min-width: 0; }
.facts span { display: block; font-size: 0.75em; color: #666; }
.facts strong { display: block; font-size: 0.85em; overflow-wrap: anywhere; }
.pipeline { display: flex; gap: 6px; flex-wrap: wrap; list-style: none; padding: 0; margin: 0 0 12px; }
.pipeline li { font-size: 11px; padding: 6px 9px; border-radius: 12px; background: #f1f5f9; color: #64748b; }
.pipeline li.current { background: #1d4ed8; color: #fff; font-weight: 700; }
.pipeline li.done { background: #e8f5e9; color: #2e7d32; }
.job-badge { padding: 2px 8px; border-radius: 12px; font-size: 0.8em; background: #e3f2fd; color: #1565c0; }
.job-parts_waiting { background: #fff3e0; color: #ef6c00; }
.job-resolved { background: #e8f5e9; color: #2e7d32; }
.job-closed { background: #f1f5f9; color: #475569; }
.line-list { list-style: none; padding: 0; margin: 0 0 10px; }
.line { border: 1px solid #eee; border-radius: 8px; padding: 10px; margin-bottom: 8px; }
.line-main { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.line-meta { display: flex; justify-content: space-between; gap: 8px; font-size: 0.85em; margin-top: 4px; }
.step-label { display: flex; align-items: center; gap: 8px; }
.step-label span.done { text-decoration: line-through; color: #94a3b8; }
.photo-flag { font-size: 11px; color: #2e7d32; white-space: nowrap; }
.photo-label { display: inline-block; margin-top: 8px; font-size: 12px; color: #1d4ed8; text-decoration: underline; cursor: pointer; min-height: 24px; }
.inline-form { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.inline-form input, .inline-form select, #signer-name { flex: 1 1 160px; min-width: 0; min-height: 44px; padding: 8px; border: 1px solid #cbd5e1; border-radius: 8px; font-size: 16px; }
.signature-pad { display: block; width: 100%; height: 160px; margin: 10px 0; border: 2px dashed #94a3b8; border-radius: 10px; background: #fff; touch-action: none; }
.actions { display: flex; gap: 8px; }
.actions button { flex: 1; min-height: 44px; }
button { min-height: 44px; border: 1px solid #cbd5e1; border-radius: 8px; background: #fff; padding: 8px 12px; font-weight: 600; font-size: 13px; }
button.primary { background: #122b52; border-color: #122b52; color: #fff; }
.muted { color: #64748b; font-size: 12px; }
.ok { color: #2e7d32; font-size: 12px; }
.error { color: #c62828; }
.notice { color: #1b5e20; background: #e8f5e9; border: 1px solid #a5d6a7; border-radius: 8px; padding: 8px; font-size: 13px; }
</style>
