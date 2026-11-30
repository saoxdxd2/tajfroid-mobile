<template>
  <div class="flex flex-col h-full w-full bg-[#f4f6f9] text-slate-900">
    <!-- Top Header -->
    <header class="safe-top sticky top-0 z-30 bg-gradient-to-r from-[#0b1c36] via-[#122b52] to-[#1a3a6b] text-white px-4 pb-3.5 shadow-md">
      <div class="max-w-xl mx-auto flex items-center justify-between gap-3">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-[#e67e22] to-[#d35400] shadow-inner flex items-center justify-center font-black text-sm tracking-tight text-white">
            TF
          </div>
          <div>
            <div class="font-bold text-[15px] tracking-wide leading-tight">{{ m.mobile_brand() }}</div>
            <div class="text-[11px] text-blue-100/80 leading-tight flex items-center gap-1.5 mt-0.5">
              <span class="w-1.5 h-1.5 rounded-full" :class="online ? (mutations.syncing ? 'bg-amber-300 animate-ping' : 'bg-emerald-400') : 'bg-amber-400'"></span>
              <span>{{ online ? (mutations.syncing ? m.mobile_mutation_syncing() : m.mobile_status_online_local()) : m.mobile_status_offline_pending() }}</span>
            </div>
          </div>
        </div>
        <LocalePicker />
        <router-link
          :to="paired ? '/account' : '/pair'"
          class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition active:scale-95 min-h-[36px] backdrop-blur-xs"
          :class="paired ? 'bg-emerald-500/20 text-emerald-100 border border-emerald-400/35' : 'bg-white/15 text-white border border-white/25'"
        >
          <span class="w-2 h-2 rounded-full" :class="paired ? 'bg-emerald-400' : 'bg-amber-300'"></span>
          <span>{{ paired ? m.mobile_status_connected_short() : m.mobile_pair_short() }}</span>
        </router-link>
      </div>
    </header>

    <!-- Offline Hold Banner -->
    <div v-if="!online" class="bg-amber-50 border-b border-amber-200 px-4 py-2 text-xs font-medium text-amber-900 text-center" role="status">
      {{ m.mobile_app_mode_hors_ligne_vos_modifications_16zil() }}
    </div>

    <!-- Urgent NO SKU Alert Banner -->
    <router-link
      v-if="noSkuCount > 0"
      to="/inventory?filter=nosku"
      class="bg-rose-600 text-white px-4 py-2 text-xs font-semibold flex items-center justify-between gap-2 hover:bg-rose-700 transition"
    >
      <span class="flex items-center gap-2">
        <span class="inline-flex items-center justify-center w-5 h-5 rounded-full bg-white/20 font-bold">!</span>
        <span>{{ m.mobile_app_urgent_hkk8t() }} {{ noSkuCount }} {{ m.mobile_app_produit_s_sans_sku_corrigez_qbb0j() }}</span>
      </span>
      <span class="underline shrink-0">{{ m.mobile_app_corriger_cdmw0() }}</span>
    </router-link>

    <!-- Main Scroll Area -->
    <main class="flex-1 overflow-y-auto px-3.5 pt-3 pb-28">
      <div class="max-w-xl mx-auto">
        <router-view />
      </div>
    </main>

    <!-- Floating Sync / Conflict Queue Bar -->
    <MutationStatus />

    <!-- More Drawer Sheet -->
    <div v-if="moreOpen" class="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-end" @click.self="moreOpen = false">
      <div class="w-full max-w-xl mx-auto bg-white rounded-t-3xl px-5 pt-3 pb-8 shadow-2xl space-y-4">
        <div class="w-10 h-1 rounded-full bg-slate-300 mx-auto"></div>
        <div class="flex items-center justify-between">
          <div>
            <h2 class="text-base font-bold text-slate-900">{{ m.mobile_app_outils_de_travail_dp2xt() }}</h2>
            <p class="text-[11px] text-slate-500">{{ m.mobile_app_acces_rapide_aux_modules_erp_mbkm0() }}</p>
          </div>
          <button type="button" @click="moreOpen = false" class="px-3.5 py-1.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold active:scale-95">{{ m.mobile_close() }}</button>
        </div>
        <div class="grid grid-cols-3 gap-2.5">
          <router-link to="/purchases" @click="moreOpen = false" class="flex flex-col items-center justify-center p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-slate-800 text-xs font-semibold gap-2 min-h-[84px] active:scale-95 transition">
            <span class="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" /></svg>
            </span>
            <span>{{ m.mobile_purchases_title() }}</span>
          </router-link>
          <router-link to="/contacts" @click="moreOpen = false" class="flex flex-col items-center justify-center p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-slate-800 text-xs font-semibold gap-2 min-h-[84px] active:scale-95 transition">
            <span class="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            </span>
            <span>{{ m.mobile_app_contacts_2ags6() }}</span>
          </router-link>
          <router-link to="/finance" @click="moreOpen = false" class="flex flex-col items-center justify-center p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-slate-800 text-xs font-semibold gap-2 min-h-[84px] active:scale-95 transition">
            <span class="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            </span>
            <span>{{ m.mobile_app_finances_7ulbv() }}</span>
          </router-link>
          <router-link to="/scans" @click="moreOpen = false" class="flex flex-col items-center justify-center p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-slate-800 text-xs font-semibold gap-2 min-h-[84px] active:scale-95 transition">
            <span class="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path stroke-linecap="round" stroke-linejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            </span>
            <span>{{ m.mobile_app_scans_157mo() }}</span>
          </router-link>
          <router-link to="/queue" @click="moreOpen = false" class="flex flex-col items-center justify-center p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-slate-800 text-xs font-semibold gap-2 min-h-[84px] active:scale-95 transition">
            <span class="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
              <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
            </span>
            <span>{{ m.mobile_queue_title() }}</span>
          </router-link>
          <router-link to="/jobs" @click="moreOpen = false" class="flex flex-col items-center justify-center p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-slate-800 text-xs font-semibold gap-2 min-h-[84px] active:scale-95 transition">
            <span class="w-9 h-9 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center">
              <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            </span>
            <span>{{ m.mobile_jobs_nav() }}</span>
          </router-link>
          <router-link :to="paired ? '/account' : '/pair'" @click="moreOpen = false" class="flex flex-col items-center justify-center p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-slate-800 text-xs font-semibold gap-2 min-h-[84px] active:scale-95 transition">
            <span class="w-9 h-9 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center">
              <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
            </span>
            <span>{{ paired ? m.mobile_devices_short() : m.mobile_pair_short() }}</span>
          </router-link>
        </div>
      </div>
    </div>

    <!-- Clean 5-Slot Mobile Bottom Nav -->
    <nav class="safe-bottom fixed bottom-0 start-0 end-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/80 rounded-t-2xl shadow-[0_-6px_24px_rgba(15,23,42,0.08)]">
      <div class="max-w-xl mx-auto grid grid-cols-5 h-16 px-1.5 py-1 gap-1">
        <router-link to="/catalog" class="nav-tab" active-class="nav-tab-active">
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h10" /></svg>
          <span>{{ m.admin_catalogue() }}</span>
        </router-link>
        <router-link to="/inventory" class="nav-tab relative" active-class="nav-tab-active">
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10" /></svg>
          <span>{{ m.mobile_app_stock_1576t() }}</span>
          <span v-if="noSkuCount" class="absolute top-1.5 end-3 px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-bold leading-tight">{{ noSkuCount }}</span>
        </router-link>
        <router-link to="/needs-pricing" class="nav-tab relative" active-class="nav-tab-active">
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M7 7h.01M7 3h5a1.99 1.99 0 011.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.99 1.99 0 013 12V7a4 4 0 014-4z" /></svg>
          <span>{{ m.mobile_app_tarifs_8f59d() }}</span>
          <span v-if="unpricedCount" class="absolute top-1.5 end-2.5 px-1.5 py-0.2 rounded-full bg-amber-600 text-white text-[10px] font-bold leading-tight">{{ unpricedCount }}</span>
        </router-link>
        <router-link to="/sales" class="nav-tab" active-class="nav-tab-active">
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" /></svg>
          <span>{{ m.mobile_sales_title() }}</span>
        </router-link>
        <button type="button" @click="moreOpen = !moreOpen" class="nav-tab" :class="{ 'nav-tab-active': moreOpen }">
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4 6h4v4H4V6zm6 0h4v4h-4V6zm6 0h4v4h-4V6zM4 14h4v4H4v-4zm6 0h4v4h-4v-4zm6 0h4v4h-4v-4z" /></svg>
          <span>{{ m.mobile_app_plus_1nd5v() }}</span>
        </button>
      </div>
    </nav>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import MutationStatus from './components/MutationStatus.vue'
import LocalePicker from './components/LocalePicker.vue'
import { useDeviceStore } from './stores/device'
import { useMutationStore } from './stores/mutations'
import { useQueueStore } from './stores/queue'
import { useInventoryStore } from './stores/inventory'
import { m } from './lib/messages.js'

const mutations = useMutationStore()
const scans = useQueueStore()
const inventory = useInventoryStore()
const device = useDeviceStore()

const moreOpen = ref(false)
const paired = computed(() => !!device.deviceToken)
const online = ref(typeof navigator === 'undefined' ? true : navigator.onLine)
const unpricedCount = computed(() => inventory.products.filter(p => !p.priced).length)
const noSkuCount = computed(() => inventory.products.filter(p => p.no_sku || p.noSku).length)

function updateOnline() {
  online.value = typeof navigator === 'undefined' ? true : navigator.onLine
  if (online.value) {
    mutations.flush().catch(() => {})
    scans.flush().catch(() => {})
  }
}

function onVisibilityChange() {
  if (document.visibilityState === 'visible' && navigator.onLine) {
    mutations.flush().catch(() => {})
    scans.flush().catch(() => {})
  }
}

onMounted(async () => {
  window.addEventListener('online', updateOnline)
  window.addEventListener('offline', updateOnline)
  document.addEventListener('visibilitychange', onVisibilityChange)
  await Promise.all([mutations.load(), scans.load(), inventory.fetchProducts().catch(() => {})])
  mutations.flush().catch(() => {})
  scans.flush().catch(() => {})
})

onUnmounted(() => {
  window.removeEventListener('online', updateOnline)
  window.removeEventListener('offline', updateOnline)
  document.removeEventListener('visibilitychange', onVisibilityChange)
})
</script>

<style scoped>
.nav-tab {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  font-size: 11px;
  font-weight: 600;
  color: #64748b;
  text-decoration: none;
  background: transparent;
  border: 0;
  border-radius: 12px;
  padding: 4px 2px;
}
.nav-tab-active {
  color: #1d4ed8;
  background: #eff6ff;
}
</style>
