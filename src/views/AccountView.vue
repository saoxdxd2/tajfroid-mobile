<template>
  <div class="view">
    <div class="row" style="justify-content:space-between;gap:12px">
      <h1>{{ m.mobile_account_title() }}</h1>
      <LocalePicker />
    </div>
    <div class="connection-card" :class="{ connected: paired }">
      <strong>{{ paired ? m.mobile_connected_to_laptop() : m.mobile_connect_to_computer() }}</strong>
      <p>{{ paired ? m.mobile_account_connected() : m.mobile_account_not_connected() }}</p>
      <p class="muted">{{ m.mobile_account_hint() }}</p>
      <router-link to="/pair" class="btn-primary">
        {{ paired ? m.mobile_account_manage_connection() : m.mobile_connect_to_computer() }}
      </router-link>
    </div>

    <h2>{{ m.mobile_account_appareils_connectes_vt78l() }}</h2>
    <button @click="loadDevices" :disabled="loading">{{ loading ? m.mobile_loading() : m.mobile_refresh() }}</button>
    <p v-if="error" class="err">{{ error }}</p>
    <ul class="list">
      <li v-for="d in devices" :key="d.id" class="card">
        <div class="row">
          <strong>{{ d.name || m.mobile_device_default_name() }} <span v-if="d.id===currentDeviceId" class="me">{{ m.mobile_account_cet_appareil_1p26m() }}</span></strong>
          <span :class="d.revokedAt ? 'revoked' : 'active'">{{ d.revokedAt ? m.mobile_device_revoked() : m.mobile_device_active() }}</span>
        </div>
        <div class="meta">{{ m.mobile_queue_id_prefix() }} {{ d.id.slice(0,12) }}{{ m.mobile_account_appaire_ssh17() }} {{ fmt(d.pairedAt) }}</div>
        <button v-if="!d.revokedAt && d.id!==currentDeviceId" class="danger" @click="revoke(d.id)">{{ m.mobile_account_revoquer_1sr56() }}</button>
        <span v-if="!d.revokedAt && d.id===currentDeviceId" class="muted">{{ m.mobile_account_l_appareil_actuel_ne_peut_aufzu() }}</span>
      </li>
    </ul>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useDeviceStore } from '../stores/device'
import { useMutationStore } from '../stores/mutations'
import { apiFetch, jsonHeaders, readError } from '../lib/api'
import { m } from '../lib/messages.js'
import LocalePicker from '../components/LocalePicker.vue'
const store = useDeviceStore()
const mutations = useMutationStore()
const paired = computed(() => !!store.deviceToken)
const currentDeviceId = computed(() => store.deviceId)
const devices = ref([])
const loading = ref(false)
const error = ref('')

async function loadDevices() {
  if (!store.deviceToken) return
  loading.value = true; error.value = ''
  try {
    const res = await apiFetch('/api/devices')
    if (!res.ok) throw new Error(await readError(res, m.mobile_error_load_devices()))
    const data = await res.json()
    devices.value = data.devices || []
  } catch (e) { error.value = e.message }
  finally { loading.value = false }
}

async function revoke(id) {
  if (!confirm(m.mobile_account_revoke_confirm())) return
  const path = `/api/devices/manage?id=${encodeURIComponent(id)}`
  const found = devices.value.find(d => d.id === id)
  const base = Number(found?.baseRevokedAt || found?.revokedAt || 0)
  const body = { baseRevokedAt: base }
  try {
    const res = await apiFetch(path, {
      method: 'DELETE', headers: jsonHeaders(), body: JSON.stringify(body),
    })
    if (res.status === 409) {
      await mutations.conflictFromResponse(res, {
        method: 'DELETE', path, body, entity: 'device', entityId: id,
        baseUpdatedAt: base, fallback: 'Conflit : appareil modifié',
      })
    }
    if (!res.ok) throw new Error(await readError(res, m.mobile_error_revoke_device()))
    await loadDevices()
  } catch (e) {
    if (!e.conflict && (!navigator.onLine || e instanceof TypeError)) {
      await mutations.enqueue({
        method: 'DELETE', path, body, entity: 'device', entityId: id, baseUpdatedAt: base,
      })
      error.value = m.mobile_account_revoke_offline()
      return
    }
    error.value = e.message
  }
}

function fmt(ts) { if (!ts) return ''; return new Date(ts * 1000).toLocaleString() }
onMounted(loadDevices)
</script>

<style scoped>
.muted { color:#666; font-size:13px; }
.me { color:#1565c0; font-size:12px; font-weight:normal; }
.err { color:#b00020; }
.list { list-style:none; padding:0; margin:12px 0; display:flex; flex-direction:column; gap:10px; }
.card { border:1px solid #ddd; border-radius:10px; padding:12px; background:#fff; }
.row { display:flex; justify-content:space-between; gap:8px; }
.meta { color:#555; font-size:13px; margin:4px 0 8px; }
.active { color:#1b7f3a; font-size:13px; }
.revoked { color:#b00020; font-size:13px; }
button { padding:8px 12px; }
button.danger { color:#b00020; }
</style>
