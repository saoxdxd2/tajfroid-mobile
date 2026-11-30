<template>
  <div class="space-y-3">
    <div class="flex items-center justify-between gap-2">
      <button type="button" @click="$router.push('/inventory')" class="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold">
        {{ m.mobile_needspricing_stock_1bkbp() }}
      </button>
      <button type="button" @click="load" class="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold">
        {{ m.dealer_refresh() }}
      </button>
    </div>

    <div>
      <h1 class="text-xl font-bold text-slate-900 m-0">{{ m.mobile_needspricing_a_tarifer_407ny() }}</h1>
      <p class="text-xs text-slate-500 mt-0.5">{{ unpriced.length }} {{ m.mobile_needspricing_no_price_hint() }}</p>
    </div>

    <p v-if="store.error && unpriced.length" class="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">{{ friendlyMessage(store.error) }}</p>
    <p v-if="store.loading && !unpriced.length" class="empty-state">{{ m.mobile_empty_checking_prices() }}</p>

    <ul v-if="unpriced.length" class="space-y-2.5 list-none p-0 m-0">
      <li
        v-for="p in unpriced"
        :key="p.sku"
        class="bg-white rounded-2xl border p-3.5 shadow-xs space-y-2"
        :class="p.noSku ? 'border-rose-300' : 'border-slate-200'"
      >
        <div class="flex items-center flex-wrap gap-1.5">
          <span class="font-mono text-xs font-bold px-2 py-0.5 rounded-md"
                :class="p.noSku ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-800'">
            {{ p.displaySku || p.sku }}
          </span>
          <span v-if="p.isReturn" class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
            {{ p.returnLabel || m.mobile_return_label() }}
          </span>
          <span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
            {{ m.mobile_inventory_stock_19zhq() }} {{ p.stock }}
          </span>
        </div>

        <p class="text-sm font-semibold text-slate-900 leading-snug">{{ p.name }}</p>

        <div class="flex items-center gap-2">
          <input
            v-model="draft[p.sku]"
            type="number"
            inputmode="decimal"
            step="0.01"
            min="0"
            :placeholder="m.mobile_inventory_prix_de_vente_dh_1sx3w()"
            :aria-label="m.mobile_needspricing_prix_de_vente_fixe_1synu()"
            class="flex-1 min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
          />
          <button type="button" @click="save(p)" class="min-h-[44px] px-4 rounded-xl bg-blue-700 text-white text-xs font-semibold">
            {{ m.mobile_needspricing_set_pin_1ja9m() }}
          </button>
          <button v-if="p.pinnedPrice" type="button" @click="clear(p)" class="min-h-[44px] px-3 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold">
            {{ m.ai_clear_key() }}
          </button>
        </div>

        <p v-if="msgs[p.sku]" class="text-xs font-semibold" :class="msgs[p.sku].startsWith('Error') ? 'text-rose-700' : 'text-emerald-700'">
          {{ msgs[p.sku] }}
        </p>
      </li>
    </ul>

    <p v-else-if="store.error" class="empty-state">
      {{ friendlyMessage(store.error) }} <router-link to="/pair" class="underline font-semibold">{{ m.mobile_connect_to_computer() }}</router-link>
    </p>
    <p v-else class="empty-state">
      {{ m.mobile_empty_needs_pricing() }} <router-link to="/catalog" class="underline font-semibold">{{ m.dealer_back_catalog() }}</router-link>
    </p>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useInventoryStore } from '../stores/inventory'
import { m, friendlyMessage } from '../lib/messages.js'
const store = useInventoryStore()
const draft = ref({})
const msgs = ref({})
const unpriced = computed(() => store.products.filter(p => !p.priced))

onMounted(load)

async function load() {
  await store.fetchProducts()
}

async function save(p) {
  const raw = draft.value[p.sku]
  const value = raw === undefined || String(raw).trim() === '' || Number(raw) === 0 ? '' : raw
  msgs.value[p.sku] = ''
  try {
    await store.setPinnedPrice({ sku: p.sku, pinnedPrice: value })
    draft.value[p.sku] = ''
    msgs.value[p.sku] = value ? 'Prix fixé enregistré.' : 'Prix fixé retiré.'
  } catch (e) {
    msgs.value[p.sku] = 'Erreur : ' + e.message
  }
}

async function clear(p) {
  draft.value[p.sku] = ''
  await save(p)
}
</script>
