<template>
  <div class="bg-white rounded-3xl border border-slate-200 p-5 shadow-sm space-y-4">
    <div class="flex items-start justify-between gap-2">
      <div>
        <h1 class="text-xl font-bold text-slate-900 m-0">{{ m.mobile_pair_title() }}</h1>
        <p class="text-xs text-slate-500 mt-1">{{ m.mobile_pair_intro() }}</p>
      </div>
      <LocalePicker />
    </div>

    <div v-if="route.query.reason === 'expired'" class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-medium" role="status">
      {{ m.mobile_pair_expired() }}
    </div>

    <div v-if="autoPairing" class="p-4 rounded-2xl bg-blue-50 text-blue-900 text-sm font-semibold text-center">
      {{ m.mobile_pair_auto_connecting() }}
    </div>

    <template v-else>
      <label class="block text-xs font-semibold text-slate-700">
        {{ m.mobile_pair_code_label() }}
        <input
          id="pair-code"
          v-model="code"
          :placeholder="m.mobile_pair_placeholder()"
          autocomplete="one-time-code"
          class="mt-1 w-full min-h-[48px] px-3.5 rounded-xl border border-slate-200 bg-slate-50 font-mono text-base tracking-widest uppercase"
        />
      </label>
      <p class="text-xs text-slate-500 m-0">{{ m.mobile_pair_code_help() }}</p>

      <details class="text-xs text-slate-600">
        <summary class="cursor-pointer font-semibold text-blue-700 py-1">{{ m.mobile_pair_advanced() }}</summary>
        <label class="block mt-2 font-semibold text-slate-700">
          {{ m.mobile_pair_relay_label() }}
          <input id="pair-relay" v-model="relayUrl" :placeholder="m.mobile_pair_relay_label()" class="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs" />
        </label>
      </details>

      <button type="button" @click="pair" :disabled="busy" class="w-full min-h-[48px] rounded-xl bg-blue-700 text-white font-semibold text-sm shadow-xs disabled:opacity-50">
        {{ m.mobile_pair_button() }}
      </button>
    </template>

    <div v-if="success" class="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-bold text-emerald-800 text-center" role="status">
      {{ success }}
    </div>
    <p v-if="status" class="text-xs font-semibold text-slate-700" role="status">{{ status }}</p>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useDeviceStore } from '../stores/device'
import { useRoute, useRouter } from 'vue-router'
import { m, friendlyMessage } from '../lib/messages.js'
import LocalePicker from '../components/LocalePicker.vue'
const code = ref('')
const scannedDeviceId = ref('')
const relayUrl = ref('')
const status = ref('')
const success = ref('')
const busy = ref(false)
const autoPairing = ref(false)
const store = useDeviceStore()
const route = useRoute()
const router = useRouter()

onMounted(() => {
  const q = route.query
  const fallbackOrigin = typeof location !== 'undefined' ? location.origin : 'https://mobile.tajfroid.com'
  const rawRelay = String(q.relay || store.relayUrl || fallbackOrigin).replace(/\/+$/, '')
  // Always use same-origin on mobile.tajfroid.com to avoid cross-origin CORS failures
  const resolvedRelay =
    typeof location !== 'undefined' && location.hostname === 'mobile.tajfroid.com'
      ? location.origin
      : rawRelay
  if (q.code || q.device) {
    relayUrl.value = resolvedRelay
    code.value = q.code ? String(q.code).trim() : ''
    scannedDeviceId.value = q.device ? String(q.device).trim() : ''
    if (q.pk) store.setDesktopPublicKey(String(q.pk))
    if (resolvedRelay) store.setRelayUrl(resolvedRelay)
    autoPair()
  } else {
    relayUrl.value = resolvedRelay
  }
})

function finishPairing() {
  status.value = m.mobile_pair_success()
  // Keep the success message on screen long enough to be read on a phone
  // before the catalog replaces this view.
  success.value = m.mobile_pair_success_toast()
  setTimeout(() => router.replace('/catalog'), 1200)
}

async function autoPair() {
  autoPairing.value = true
  status.value = m.mobile_pair_auto_connecting()
  try {
    await store.pair(code.value, scannedDeviceId.value)
    finishPairing()
  } catch (e) {
    status.value = friendlyMessage(e) || m.mobile_pair_failed()
    autoPairing.value = false
  }
}

async function pair() {
  if (busy.value || success.value) return
  if (!code.value) { status.value = m.mobile_pair_missing_code(); return }
  if (!relayUrl.value) { status.value = m.mobile_pair_missing_relay(); return }
  busy.value = true
  status.value = m.mobile_pair_connecting()
  success.value = ''
  try {
    store.setRelayUrl(relayUrl.value)
    await store.pair(code.value)
    finishPairing()
  } catch (e) {
    status.value = friendlyMessage(e) || m.mobile_pair_failed()
  } finally {
    busy.value = false
  }
}
</script>
