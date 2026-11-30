<template>
  <div class="space-y-3">
    <!-- Header -->
    <div class="flex items-center justify-between gap-2">
      <div>
        <h1 class="text-xl font-bold text-slate-900 m-0">{{ m.nav_catalog() }}</h1>
        <p class="text-xs text-slate-500 m-0">
          {{ filtered.length }} {{ m.mobile_catalog_visible_12vf0() }} {{ unpricedCount }} unpriced
          <span v-if="snapshotAt" class="text-emerald-600 font-semibold"> {{ m.mobile_catalog_synced_l2vjf() }}</span>
        </p>
      </div>
      <button type="button" @click="reload" class="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold shadow-xs active:scale-95 transition">
        {{ m.mobile_catalog_sync_1nd4u() }}
      </button>
    </div>

    <!-- Search -->
    <div class="relative">
      <svg class="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" /></svg>
      <input
        v-model="q"
        type="search"
        :placeholder="m.mobile_catalog_search_sku_product_name_brand_vlnrb()"
        class="w-full min-h-[44px] ps-10 pe-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
    </div>

    <p v-if="error" class="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">{{ error }}</p>

    <ul class="space-y-2 list-none p-0 m-0">
      <li
        v-for="p in filtered"
        :key="p.sku"
        class="bg-white rounded-2xl border p-3.5 shadow-xs flex items-center justify-between gap-3"
        :class="p.noSku ? 'border-rose-300' : 'border-slate-200'"
      >
        <div class="flex items-center gap-3 min-w-0 flex-1">
          <img
            v-if="hasImage(p)"
            :src="p.thumbnail_url"
            :alt="p.name || p.displaySku || p.sku"
            loading="lazy"
            decoding="async"
            width="48"
            height="48"
            class="w-12 h-12 rounded-xl object-cover bg-slate-100 border border-slate-200 shrink-0"
            @error="onImgError(p)"
          />
          <div
            v-else
            class="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 text-sm font-bold flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            {{ productInitial(p) }}
          </div>

          <div class="min-w-0">
            <div class="flex items-center flex-wrap gap-1.5">
              <span class="font-mono text-xs font-bold px-2 py-0.5 rounded-md"
                    :class="p.noSku ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-800'">
                {{ p.displaySku || p.sku }}
              </span>
              <span v-if="p.isReturn" class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
                {{ p.returnLabel || m.mobile_return_label() }}
              </span>
            </div>
            <p class="text-sm font-semibold text-slate-900 mt-1 leading-snug truncate">{{ p.name }}</p>
            <p class="text-xs text-slate-500 mt-0.5 truncate">{{ [p.brand, p.category].filter(Boolean).join(' · ') }}</p>
          </div>
        </div>

        <div class="text-right shrink-0">
          <div v-if="p.priced" class="text-sm font-bold text-slate-900">{{ p.effectivePrice }} DH</div>
          <router-link v-else to="/needs-pricing" class="inline-block text-[11px] font-bold px-2 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
            {{ m.product_no_price_available() }}
          </router-link>
          <div
            v-if="Number(p.market_price) > 0"
            class="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-teal-50 text-teal-700 border border-teal-200"
            :title="m.mobile_market_price_help()"
          >
            <span>{{ m.mobile_market_price() }}: {{ p.market_price }} DH</span>
            <a
              v-if="p.market_price_url"
              :href="p.market_price_url"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center text-teal-700 hover:text-teal-900"
              :aria-label="m.mobile_view_source()"
              :title="m.mobile_view_source()"
              @click.stop
            >
              <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </a>
          </div>
          <div class="text-xs text-slate-500 mt-1">{{ m.mobile_catalog_qty_1nd62() }} <strong class="text-slate-900">{{ p.stock }}</strong></div>
        </div>
      </li>
    </ul>

    <p v-if="!filtered.length" class="empty-state">{{ m.mobile_empty_catalog() }}</p>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useCatalogStore } from '../stores/catalog'
import { m } from '../lib/messages.js'
const store = useCatalogStore()
const q = ref('')
const error = ref('')
const brokenImages = ref(new Set())

function imgKey(p) {
  return String(p?.sku || p?.displaySku || p?.name || '')
}

function onImgError(p) {
  const key = imgKey(p)
  if (!key) return
  const next = new Set(brokenImages.value)
  next.add(key)
  brokenImages.value = next
}

function hasImage(p) {
  return !!(p?.thumbnail_url && !brokenImages.value.has(imgKey(p)))
}

function productInitial(p) {
  return ((p?.brand || p?.name || '?').trim()[0] || '?').toUpperCase()
}

const unpricedCount = computed(() => store.products.filter(p => !p.priced).length)
const filtered = computed(() => {
  const term = q.value.toLowerCase().trim()
  return store.products.filter(p => {
    if (!term) return true
    return `${p.sku} ${p.displaySku || ''} ${p.name} ${p.brand || ''} ${p.category || ''}`.toLowerCase().includes(term)
  })
})
const snapshotAt = computed(() => store.snapshotAt)

onMounted(reload)

async function reload() {
  error.value = ''
  try {
    await store.refresh(true)
  } catch (e) {
    error.value = e.message
  }
}
</script>
