<template>
  <div class="space-y-3">
    <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
      <h1 class="text-xl font-bold text-slate-900 m-0">{{ m.mobile_apkinstall_installer_l_apk_3clum() }}</h1>
      <p class="text-xs text-slate-500 m-0">
        {{ m.mobile_apkinstall_telechargez_le_dernier_apk_depuis_189ri() }}
      </p>

      <div v-if="apkUrl" class="space-y-2">
        <a
          :href="apkUrl"
          download
          class="w-full inline-flex items-center justify-center gap-2 min-h-[44px] rounded-xl bg-[#122b52] text-white font-semibold text-sm shadow-xs active:scale-[0.99] transition"
        >
          {{ m.mobile_apkinstall_telecharger_l_apk_1r3kf() }}
        </a>
        <p class="text-xs text-slate-500 m-0 text-center">
          {{ m.mobile_apkinstall_apres_le_telechargement_appuyez_sur_tvtmm() }}
        </p>
        <p v-if="apkSha256" class="text-[10px] font-mono text-slate-400 text-center break-all">
          {{ m.mobile_apkinstall_sha_256_2o76p() }} {{ apkSha256 }}
        </p>
      </div>

      <div v-else class="text-center py-6">
        <p class="text-sm text-slate-500">{{ status }}</p>
        <button
          type="button"
          @click="checkForApk"
          class="mt-3 px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold shadow-xs active:scale-95 transition"
        >
          {{ m.mobile_apkinstall_verifier_l_apk_1348h() }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { apiFetch, readError, getRelayUrl } from '../lib/api'
import { m } from '../lib/messages.js'

const apkUrl = ref('')
const apkSha256 = ref('')
const status = ref('Vérification de l’APK disponible…')

async function checkForApk() {
  status.value = m.mobile_apk_checking()
  const base = getRelayUrl()
  if (!base) {
    status.value = m.mobile_apk_not_connected()
    return
  }
  try {
    const res = await apiFetch('/api/apk/latest')
    if (!res.ok) {
      status.value = res.status === 404 ? m.mobile_apk_none_available() : await readError(res, m.mobile_error_check_apk())
      return
    }
    const data = await res.json()
    apkUrl.value = data?.url || ''
    apkSha256.value = data?.sha256 || ''
    status.value = apkUrl.value ? m.mobile_apk_ready() : m.mobile_apk_none_available()
  } catch (e) {
    status.value = e?.message || 'Impossible de vérifier l’APK'
  }
}

onMounted(() => { checkForApk() })
</script>
