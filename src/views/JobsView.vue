<template>
  <div class="space-y-3">
    <div class="flex items-center justify-between gap-2">
      <div>
        <h1 class="text-xl font-bold text-slate-900 m-0">{{ m.mobile_jobs_title() }}</h1>
        <p class="text-xs text-slate-500 m-0">{{ m.mobile_jobs_count({ count: filtered.length }) }}</p>
      </div>
      <button
        type="button"
        @click="load"
        :disabled="store.loading"
        class="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold shadow-xs active:scale-95 transition disabled:opacity-50"
      >
        {{ m.mobile_jobs_refresh() }}
      </button>
    </div>

    <p v-if="savedOffline" class="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800" role="status">
      {{ m.mobile_saved_offline() }}
    </p>

    <div class="space-y-2">
      <div class="relative">
        <svg class="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" /></svg>
        <input
          v-model="q"
          type="search"
          :placeholder="m.mobile_jobs_search()"
          class="w-full min-h-[44px] ps-10 pe-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>
      <div class="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          v-for="f in filters"
          :key="f.value"
          type="button"
          @click="statusFilter = f.value"
          class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition"
          :class="statusFilter === f.value ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'"
        >
          {{ f.label }}
        </button>
      </div>
    </div>

    <p v-if="store.loading" class="text-sm text-slate-500 text-center py-4">{{ m.mobile_jobs_loading() }}</p>
    <p v-if="store.error" class="flex items-center justify-between gap-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3" role="alert">
      <span>{{ store.error }}</span>
      <button type="button" @click="load" class="shrink-0 px-3 py-1.5 rounded-full bg-rose-100 text-rose-700 font-semibold text-[10px]">{{ m.mobile_retry() }}</button>
    </p>

    <ul class="space-y-2 list-none p-0 m-0">
      <li v-for="job in filtered" :key="job.id">
        <router-link :to="'/jobs/' + job.id" class="block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
          <article class="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs active:scale-[0.99] transition">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="font-mono text-xs font-bold text-slate-900">{{ job.jobNumber }}</span>
                  <span class="job-badge" :class="'job-' + job.status">
                    <span aria-hidden="true">{{ statusIcon(job.status) }}</span>
                    {{ jobStatusLabel(job.status) }}
                  </span>
                </div>
                <p class="text-sm font-medium text-slate-700 truncate mt-1">{{ job.customerName || m.mobile_jobs_unknown_client() }}</p>
                <p class="text-xs text-slate-500 mt-0.5 truncate">{{ job.address || m.mobile_jobs_unknown_address() }}</p>
              </div>
              <div class="text-right shrink-0">
                <span class="text-[11px] font-semibold" :class="slaClass(job)">{{ slaLabel(job) }}</span>
                <svg class="w-4 h-4 text-slate-400 mt-2 ml-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
              </div>
            </div>
            <div class="mt-2 pt-2 border-t border-slate-100 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-500">
              <span v-if="job.equipmentSerial" class="font-mono">{{ m.mobile_jobs_serial() }} {{ job.equipmentSerial }}</span>
              <span v-if="hasGps(job)">{{ m.mobile_jobs_gps() }} {{ job.latitude.toFixed(5) }}, {{ job.longitude.toFixed(5) }}</span>
              <span v-if="job.hasSignature" class="text-emerald-700">✓ {{ m.mobile_jobs_signature() }}</span>
            </div>
          </article>
        </router-link>
      </li>
    </ul>

    <div v-if="!store.loading && !filtered.length" class="empty-card">
      <div class="text-2xl" aria-hidden="true">🧰</div>
      <h2 class="text-sm font-bold text-slate-900 m-0">{{ isFiltered ? m.mobile_jobs_empty_filtered_title() : m.mobile_jobs_empty_title() }}</h2>
      <p class="text-xs text-slate-500 m-0">{{ isFiltered ? m.mobile_jobs_empty_filtered_body() : m.mobile_jobs_empty_body() }}</p>
      <button
        v-if="isFiltered"
        type="button"
        @click="clearFilters"
        class="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700"
      >
        {{ m.mobile_jobs_empty_clear() }}
      </button>
      <button
        v-else
        type="button"
        @click="load"
        :disabled="store.loading"
        class="px-3.5 py-2 rounded-xl bg-[#122b52] text-white text-xs font-semibold disabled:opacity-50"
      >
        {{ m.mobile_jobs_empty_cta() }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useJobsStore, JOB_STATUSES } from '../stores/jobs'
import { m, formatDuration, jobStatusLabel } from '../lib/messages.js'
const store = useJobsStore()
const q = ref('')
const statusFilter = ref('all')
const savedOffline = ref(false)
const now = ref(Date.now())
let timer = null

const filters = computed(() => [
  { label: m.mobile_jobs_all(), value: 'all' },
  ...JOB_STATUSES.map(status => ({ label: jobStatusLabel(status), value: status })),
])

const isFiltered = computed(() => !!q.value.trim() || statusFilter.value !== 'all')

const filtered = computed(() => {
  const term = q.value.toLowerCase().trim()
  return store.jobs.filter(job => {
    if (statusFilter.value !== 'all' && job.status !== statusFilter.value) return false
    if (!term) return true
    return [job.jobNumber, job.customerName, job.equipmentSerial, job.address]
      .join(' ').toLowerCase().includes(term)
  })
})

function hasGps(job) {
  return Number.isFinite(job.latitude) && Number.isFinite(job.longitude)
}

function statusIcon(status) {
  return {
    open: '○', assigned: '●', parts_waiting: '◐', resolved: '✓', closed: '■',
  }[status] || '○'
}

function slaMinutes(job) {
  if (!job.slaDueAt) return null
  return Math.round((job.slaDueAt * 1000 - now.value) / 60000)
}

function slaLabel(job) {
  const minutes = slaMinutes(job)
  if (minutes === null) return m.mobile_jobs_sla_none()
  return minutes < 0 ? m.mobile_jobs_sla_overdue_by({ duration: formatDuration(-minutes) }) : m.mobile_jobs_sla_due_in({ duration: formatDuration(minutes) })
}

function slaClass(job) {
  const minutes = slaMinutes(job)
  if (minutes === null) return 'text-slate-400'
  if (minutes < 0) return 'text-rose-600'
  if (minutes < 120) return 'text-amber-600'
  return 'text-emerald-700'
}

function clearFilters() {
  q.value = ''
  statusFilter.value = 'all'
}

async function load() {
  await store.fetchJobs()
  if (!navigator.onLine) savedOffline.value = true
}

onMounted(() => {
  load()
  timer = setInterval(() => { now.value = Date.now() }, 30000)
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
})
</script>

<style scoped>
.job-badge {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 12px;
  font-size: 0.8em; background: #eef2ff; color: #3730a3;
}
.job-open { background: #e3f2fd; color: #1565c0; }
.job-assigned { background: #ede9fe; color: #6d28d9; }
.job-parts_waiting { background: #fff3e0; color: #ef6c00; }
.job-resolved { background: #e8f5e9; color: #2e7d32; }
.job-closed { background: #f1f5f9; color: #475569; }
.empty-card {
  display: flex; flex-direction: column; align-items: center; gap: 8px;
  padding: 24px 16px; text-align: center; background: #fff;
  border: 1px dashed #cbd5e1; border-radius: 16px;
}
</style>
