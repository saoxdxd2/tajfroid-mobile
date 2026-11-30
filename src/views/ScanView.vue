<template>
  <div class="view">
    <h1>{{ m.mobile_scan_title() }}</h1>

    <div class="card">
      <label class="field-label">{{ m.mobile_scan_operation_label() }}</label>
      <div class="seg-row">
        <button type="button" :class="['seg-btn', { active: docKind === 'Achat' }]" :disabled="busy" @click="docKind = 'Achat'">
          {{ m.mobile_scan_purchase() }}
        </button>
        <button type="button" :class="['seg-btn', { active: docKind === 'Vente' }]" :disabled="busy" @click="docKind = 'Vente'">
          {{ m.mobile_scan_sale() }}
        </button>
      </div>

      <div class="actions-row">
        <label for="scan-camera" class="btn-primary photo-button">
          {{ m.mobile_scan_take_photo() }}
        </label>
        <input id="scan-camera" class="sr-only" type="file" accept="image/*" capture="environment" :disabled="busy" :aria-label="m.mobile_scan_camera_input()" @change="onFile" />

        <label for="scan-file" class="btn-secondary photo-button">
          {{ m.mobile_scan_choose_file() }}
        </label>
        <input id="scan-file" class="sr-only" type="file" accept="image/*,application/pdf,.xlsx,.xls,.csv" :disabled="busy" :aria-label="m.mobile_scan_file_input()" @change="onFile" />
      </div>

      <div v-if="previewUrl" class="preview-box">
        <img :src="previewUrl" :alt="m.mobile_scan_preview_alt()" class="preview-img" />
      </div>
      <p v-else-if="selectedFileName" class="file-chip">{{ m.mobile_scan_file_attached() }} {{ selectedFileName }}</p>

      <p v-if="error" class="status error-banner" role="alert">{{ error }}</p>
      <p v-else-if="status" class="status" role="status">{{ status }}</p>
    </div>
  </div>
</template>

<script setup>
import { computed, onUnmounted, ref } from 'vue'
import { useQueueStore } from '../stores/queue'
import { m, friendlyMessage } from '../lib/messages.js'
const MAX_SCAN_BYTES = 15 * 1024 * 1024
const ALLOWED_MIME = new Set([
  'application/pdf',
  'text/csv', 'application/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
])
const ALLOWED_EXT = /\.(png|jpe?g|gif|webp|heic|heif|avif|bmp|pdf|xlsx?|csv)$/i

const queue = useQueueStore()
const status = ref('')
const error = ref('')
const busy = ref(false)
const docKind = ref('Achat')
const previewUrl = ref('')
const selectedFileName = ref('')

const docKindLabel = computed(() => docKind.value === 'Achat' ? m.mobile_scan_purchase() : m.mobile_scan_sale())

function clearPreview() {
  if (!previewUrl.value) return
  URL.revokeObjectURL(previewUrl.value)
  previewUrl.value = ''
}

function isAllowedFile(file) {
  const type = String(file.type || '').toLowerCase()
  if (type.startsWith('image/') || ALLOWED_MIME.has(type)) return true
  // Some mobile browsers leave type blank (or generic) for spreadsheets.
  return (!type || type === 'application/octet-stream') && ALLOWED_EXT.test(String(file.name || ''))
}

async function onFile(e) {
  const input = e.target
  const file = input?.files?.[0]
  if (!file) return
  status.value = ''
  error.value = ''
  busy.value = true
  try {
    if (!isAllowedFile(file)) throw new Error(m.mobile_scan_bad_type())
    if (file.size > MAX_SCAN_BYTES) throw new Error(m.mobile_scan_too_large())
    if (!file.size) throw new Error(m.mobile_scan_empty_file())

    clearPreview()
    selectedFileName.value = `${file.name} (${docKindLabel.value})`
    if (file.type.startsWith('image/')) previewUrl.value = URL.createObjectURL(file)

    status.value = m.mobile_scan_queueing()
    await queue.enqueue(file, { docKind: docKind.value })
    status.value = `${m.mobile_scan_saved()} (${docKindLabel.value})`
  } catch (e) {
    clearPreview()
    selectedFileName.value = ''
    status.value = ''
    error.value = [m.mobile_scan_bad_type(), m.mobile_scan_too_large(), m.mobile_scan_empty_file()].includes(e?.message)
      ? e.message
      : `${m.mobile_scan_error_prefix()} ${friendlyMessage(e)}`
  } finally {
    busy.value = false
    // Let the user pick the same file again after a failed or repeated scan.
    if (input) input.value = ''
  }
}

onUnmounted(clearPreview)
</script>

<style scoped>
.card { background: #fff; border-radius: 12px; padding: 16px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); display: flex; flex-direction: column; gap: 14px; }
.field-label { font-weight: 600; font-size: 0.9rem; color: #334155; }
.seg-row { display: flex; gap: 8px; }
.seg-btn { flex: 1; padding: 10px; border-radius: 8px; border: 1px solid #cbd5e1; background: #f8fafc; font-weight: 600; cursor: pointer; }
.seg-btn.active { background: #0f172a; color: #fff; border-color: #0f172a; }
.seg-btn:disabled { opacity: 0.5; }
.actions-row { display: flex; flex-direction: column; gap: 10px; }
.photo-button { display: inline-flex; align-items: center; justify-content: center; padding: 12px 16px; border-radius: 8px; font-weight: 600; cursor: pointer; text-align: center; }
.btn-secondary { background: #e2e8f0; color: #0f172a; }
.preview-box { margin-top: 4px; border-radius: 8px; overflow: hidden; border: 1px solid #e2e8f0; max-height: 280px; }
.preview-img { width: 100%; height: auto; display: block; object-fit: contain; }
.file-chip { padding: 8px 12px; background: #f1f5f9; border-radius: 6px; font-size: 0.9rem; color: #334155; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
.status { margin-top: 4px; color: #1b5e20; font-weight: 600; }
.error-banner { color: #b00020; background: #ffebee; border: 1px solid #ffcdd2; border-radius: 8px; padding: 8px 12px; }
</style>
