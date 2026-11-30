import { defineStore } from 'pinia'
import { m } from '../lib/messages.js'
import { ref } from 'vue'
import { apiFetch, jsonHeaders, readError } from '../lib/api'
import { useMutationStore } from './mutations'

export const useSupplierStore = defineStore('suppliers', () => {
  const suppliers = ref([])
  const loading = ref(false)
  const error = ref('')

  async function fetchAll() {
    loading.value = true
    error.value = ''
    try {
      const res = await apiFetch('/api/suppliers')
      if (!res.ok) throw new Error(m.mobile_error_fetch({ resource: m.mobile_resource_suppliers() }))
      const data = await res.json()
      suppliers.value = data.suppliers || []
    } catch (e) {
      error.value = e.message
    } finally {
      loading.value = false
    }
  }

  async function create(supplier) {
    const body = { ...supplier }
    if (!body.id) body.id = crypto.randomUUID()
    try {
      const res = await apiFetch('/api/suppliers', {
        method: 'POST',
        headers: jsonHeaders(),
        body: JSON.stringify(body),
      })
      if (!res.ok) throw new Error(await readError(res, m.mobile_error_create({ resource: m.mobile_resource_supplier() })))
    } catch (e) {
      if (!navigator.onLine || e instanceof TypeError) {
        await useMutationStore().enqueue({ method: 'POST', path: '/api/suppliers', body, entity: 'supplier', entityId: body.id })
        suppliers.value.unshift({ ...body, _pending: true })
        return
      }
      throw e
    }
    await fetchAll()
  }

  async function update(id, updates) {
    const body = { ...updates }
    try {
      const res = await apiFetch(`/api/suppliers/manage?id=${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: jsonHeaders(),
        body: JSON.stringify(body),
      })
      if (res.status === 409) await useMutationStore().conflictFromResponse(res, { method:'PUT', path:`/api/suppliers/manage?id=${encodeURIComponent(id)}`, body, entity:'supplier', entityId:id, baseUpdatedAt: body.baseUpdatedAt, fallback: 'Conflict: record changed' })
      if (!res.ok) throw new Error(await readError(res, m.mobile_error_update({ resource: m.mobile_resource_supplier() })))
    } catch (e) {
      if (!e.conflict && (!navigator.onLine || e instanceof TypeError)) {
        await useMutationStore().enqueue({ method: 'PUT', path: `/api/suppliers/manage?id=${encodeURIComponent(id)}`, body, entity: 'supplier', entityId: id, baseUpdatedAt: body.baseUpdatedAt })
        return
      }
      throw e
    }
    await fetchAll()
  }

  async function archive(id, baseUpdatedAt) {
    const q = baseUpdatedAt ? `&baseUpdatedAt=${encodeURIComponent(baseUpdatedAt)}` : ''
    try {
      const res = await apiFetch(`/api/suppliers/manage?id=${encodeURIComponent(id)}${q}`, { method: 'DELETE' })
      if (res.status === 409) await useMutationStore().conflictFromResponse(res, { method:'DELETE', path:`/api/suppliers/manage?id=${encodeURIComponent(id)}${q}`, body:null, entity:'supplier', entityId:id, baseUpdatedAt, fallback: 'Conflict' })
      if (!res.ok) throw new Error(m.mobile_error_archive({ resource: m.mobile_resource_supplier() }))
    } catch (e) {
      if (!e.conflict && (!navigator.onLine || e instanceof TypeError)) {
        await useMutationStore().enqueue({ method: 'DELETE', path: `/api/suppliers/manage?id=${encodeURIComponent(id)}${q}`, body: null, entity: 'supplier', entityId: id, baseUpdatedAt })
        return
      }
      throw e
    }
    await fetchAll()
  }

  return { suppliers, loading, error, fetchAll, create, update, archive }
})