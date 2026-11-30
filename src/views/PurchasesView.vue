<template>
  <div class="space-y-3">
    <!-- Header -->
    <div class="flex items-center justify-between gap-2">
      <div>
        <h1 class="text-xl font-bold text-slate-900 m-0">{{ m.mobile_purchases_title() }}</h1>
        <p class="text-xs text-slate-500 m-0">{{ m.mobile_purchases_count({ count: filtered.length }) }}</p>
      </div>
      <div class="flex items-center gap-2">
        <button type="button" @click="load" :disabled="refreshing" class="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold shadow-xs active:scale-95 transition disabled:opacity-50">
          {{ m.mobile_purchases_refresh() }}
        </button>
        <button type="button" @click="showNew = !showNew" :disabled="submitting" class="px-3.5 py-2 rounded-xl bg-[#122b52] text-white text-xs font-semibold shadow-xs active:scale-95 transition disabled:opacity-50">
          {{ showNew ? m.mobile_purchases_cancel() : m.mobile_purchases_new_purchase() }}
        </button>
      </div>
    </div>

    <div v-if="savedOffline" class="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800" role="status">
      {{ m.mobile_saved_offline() }}
    </div>

    <!-- Search + Filter Pills -->
    <div class="space-y-2">
      <div class="relative">
        <svg class="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" /></svg>
        <input
          v-model="q"
          type="search"
          :placeholder="m.mobile_purchases_search()"
          class="w-full min-h-[44px] ps-10 pe-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>
      <div class="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          v-for="f in filters"
          :key="f.value"
          type="button"
          @click="stateFilter = f.value"
          class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition"
          :class="stateFilter === f.value ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'"
        >
          {{ f.label }}
        </button>
      </div>
    </div>

    <!-- Create Draft Purchase -->
    <div v-if="showNew" class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
      <h3 class="text-sm font-bold text-slate-900">{{ m.mobile_purchases_new_draft() }}</h3>
      <label class="block text-xs font-semibold text-slate-600">
        {{ m.mobile_purchases_supplier() }}
        <select v-model="form.supplierId" class="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm">
          <option value="">{{ m.mobile_purchases_select_supplier() }}</option>
          <option v-for="s in suppliers.suppliers" :key="s.id" :value="s.id">{{ s.companyName }}</option>
        </select>
      </label>
      <div class="grid grid-cols-2 gap-2">
        <label class="block text-xs font-semibold text-slate-600">
          {{ m.mobile_purchases_reference() }}
          <input v-model="form.reference" maxlength="64" :placeholder="m.mobile_purchases_reference_placeholder()" class="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
        </label>
        <label class="block text-xs font-semibold text-slate-600">
          {{ m.mobile_purchases_purchase_date() }}
          <input v-model="form.purchaseDate" type="date" class="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
        </label>
      </div>
      <label class="block text-xs font-semibold text-slate-600">
        {{ m.mobile_purchases_supplier_invoice_no() }}
        <input v-model="form.supplierInvoiceNo" maxlength="64" :placeholder="m.mobile_purchases_supplier_invoice_placeholder()" class="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
      </label>
      <button type="button" @click="createPurchase" :disabled="!form.supplierId || submitting" class="w-full min-h-[44px] rounded-xl bg-[#122b52] text-white font-semibold text-sm disabled:opacity-50 active:scale-[0.99] transition">
        {{ submitting ? m.mobile_saving() : m.mobile_purchases_create_draft() }}
      </button>
      <p v-if="msg" class="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5" role="alert">{{ msg }}</p>
    </div>

    <p v-if="store.loading" class="text-sm text-slate-500 text-center py-4">{{ m.mobile_purchases_loading() }}</p>
    <p v-if="store.error" class="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3" role="alert">{{ store.error }}</p>

    <!-- Purchase Cards -->
    <ul class="space-y-2 list-none p-0 m-0">
      <li
        v-for="p in filtered"
        :key="p.id"
        @click="$router.push('/purchases/' + p.id)"
        class="bg-white rounded-2xl border border-slate-200 p-3.5 shadow-xs flex items-center justify-between gap-3 active:scale-[0.99] transition cursor-pointer"
      >
        <div class="min-w-0">
          <div class="flex items-center gap-2">
            <span class="font-mono text-xs font-bold text-slate-900">{{ p.reference }}</span>
            <span class="badge" :class="p.state === 'Validated' ? 'validated' : 'draft'">{{ stateFr(p.state) }}</span>
          </div>
          <p class="text-sm font-medium text-slate-700 truncate mt-1">{{ p.supplierName || m.mobile_purchases_unknown_supplier() }}</p>
          <p v-if="p.supplierInvoiceNo" class="text-[11px] text-slate-400 mt-0.5">{{ m.mobile_purchases_invoice_prefix() }} {{ p.supplierInvoiceNo }}</p>
        </div>
        <div class="text-right shrink-0 flex items-center gap-2">
          <span class="text-sm font-bold text-slate-900">{{ formatAmount(p.totalAmount) }} DH</span>
          <svg class="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
        </div>
      </li>
    </ul>

    <div v-if="!store.loading && !filtered.length" class="empty-card">
      <div class="text-2xl" aria-hidden="true">📦</div>
      <h2 class="text-sm font-bold text-slate-900 m-0">{{ isFiltered ? m.mobile_empty_states_purchases_filtered_title() : m.mobile_empty_states_purchases_title() }}</h2>
      <p class="text-xs text-slate-500 m-0">{{ isFiltered ? m.mobile_empty_states_purchases_filtered_body() : m.mobile_empty_states_purchases_body() }}</p>
      <button
        v-if="isFiltered"
        type="button"
        @click="clearFilters"
        class="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700"
      >
        {{ m.mobile_empty_states_purchases_clear() }}
      </button>
      <button
        v-else
        type="button"
        @click="showNew = true"
        class="px-3.5 py-2 rounded-xl bg-[#122b52] text-white text-xs font-semibold"
      >
        {{ m.mobile_empty_states_purchases_cta() }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { usePurchaseStore } from '../stores/purchases'
import { useSupplierStore } from '../stores/suppliers'
import { parseSafeUnixDate, formatSafeMoney } from '../lib/validation'
import { m, friendlyMessage } from '../lib/messages.js'

const store = usePurchaseStore()
const suppliers = useSupplierStore()
const router = useRouter()
const q = ref('')
const showNew = ref(false)
const msg = ref('')
const savedOffline = ref(false)
const submitting = ref(false)
const refreshing = ref(false)
const stateFilter = ref('all')
const form = ref({ supplierId: '', reference: '', supplierInvoiceNo: '', purchaseDate: '' })

const filters = computed(() => [
  { label: m.mobile_purchases_all(), value: 'all' },
  { label: m.mobile_purchases_draft(), value: 'Draft' },
  { label: m.mobile_purchases_validated(), value: 'Validated' },
])

const isFiltered = computed(() => !!q.value.trim() || stateFilter.value !== 'all')

const filtered = computed(() => {
  const term = q.value.toLowerCase().trim()
  return store.purchases.filter(p => {
    if (stateFilter.value !== 'all' && p.state !== stateFilter.value) return false
    if (!term) return true
    return (`${p.reference} ${p.supplierName} ${p.supplierInvoiceNo}`).toLowerCase().includes(term)
  })
})

function formatAmount(value) {
  return formatSafeMoney(value)
}

function stateFr(state) {
  return {
    Draft: m.mobile_inventory_status_draft(),
    Validated: m.mobile_status_validated(),
    Paid: m.mobile_status_paid(),
    Cancelled: m.mobile_status_cancelled(),
  }[state] || state
}

function clearFilters() {
  q.value = ''
  stateFilter.value = 'all'
}

onMounted(async () => {
  await load()
})

async function load() {
  if (refreshing.value) return
  refreshing.value = true
  try {
    await Promise.all([store.fetchAll(), suppliers.fetchAll()])
  } finally {
    refreshing.value = false
  }
}

async function createPurchase() {
  if (submitting.value || !form.value.supplierId) return
  submitting.value = true
  msg.value = ''
  savedOffline.value = false
  try {
    const payload = { ...form.value }
    const purchaseDate = parseSafeUnixDate(payload.purchaseDate)
    if (payload.purchaseDate && purchaseDate === null) throw new Error(m.mobile_purchase_invalid_date())
    if (purchaseDate !== null) payload.purchaseDate = purchaseDate
    else delete payload.purchaseDate

    const data = await store.create(payload)
    form.value = { supplierId: '', reference: '', supplierInvoiceNo: '', purchaseDate: '' }
    showNew.value = false
    if (data?.queued) {
      // No detail record on the phone yet: keep the list visible until sync.
      savedOffline.value = true
      return
    }
    if (data?.idempotent) {
      // A replayed reference already exists on the server; do not open a
      // detail route with a client id that may not match the server record.
      msg.value = m.mobile_saved_duplicate()
      return
    }
    router.push('/purchases/' + data.id)
  } catch (e) {
    msg.value = friendlyMessage(e)
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.badge { padding: 2px 8px; border-radius: 12px; font-size: 0.8em; background: #eee; color: #333; }
.badge.draft { background: #eceff1; color: #455a64; }
.badge.validated { background: #e8f5e9; color: #2e7d32; }
.empty-card {
  display: flex; flex-direction: column; align-items: center; gap: 8px;
  padding: 24px 16px; text-align: center; background: #fff;
  border: 1px dashed #cbd5e1; border-radius: 16px;
}
</style>
