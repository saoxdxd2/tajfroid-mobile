<template>
  <div class="view">
    <h1>{{ m.mobile_customers_customers_crm_vg55z() }}</h1>
    <div class="toolbar">
      <input v-model="q" :placeholder="m.mobile_customers_search_name_phone_ice_o49et()" />
      <button @click="showAdd = !showAdd">{{ showAdd ? m.mobile_cancel() : m.mobile_scan_add_short() }}</button>
      <button @click="load">{{ m.dealer_refresh() }}</button>
    </div>

    <div v-if="showAdd" class="form-card">
      <h3>{{ m.mobile_customers_nouveau_client_m1fry() }}</h3>
      <select v-model="form.partyType">
        <option value="enterprise">{{ m.mobile_customers_enterprise_1l6q9() }}</option>
        <option value="individual">{{ m.mobile_customers_individual_a4lfo() }}</option>
      </select>
      <template v-if="form.partyType === 'individual'">
        <input v-model="form.firstName" :placeholder="m.mobile_customers_first_name_1q0xo()" />
        <input v-model="form.lastName" :placeholder="m.mobile_customers_last_name_1nyld()" />
      </template>
      <template v-else>
        <input v-model="form.companyName" :placeholder="m.mobile_customers_company_name_pdgzb()" />
      </template>
      <input v-model="form.contactName" :placeholder="m.mobile_customers_contact_name_pa5b5()" />
      <input v-model="form.phone" :placeholder="m.admin_phone()" />
      <input v-model="form.email" :placeholder="m.admin_email()" />
      <input v-model="form.iceNumber" :placeholder="m.mobile_customers_ice_number_1mfvs()" />
      <button @click="addCustomer">{{ m.admin_save() }}</button>
      <p v-if="msg" class="msg">{{ msg }}</p>
    </div>

    <p v-if="store.loading">{{ m.dealer_loading() }}</p>
    <p v-if="store.error" class="error">{{ store.error }}</p>

    <ul class="item-list">
      <li v-for="c in filtered" :key="c.id" class="item">
        <div class="item-header">
          <strong>{{ c.companyName }}</strong>
          <span class="badge">{{ c.partyType }}</span>
        </div>
        <div class="item-details">
          <span v-if="c.phone">📞 {{ c.phone }}</span>
          <span v-if="c.email">✉ {{ c.email }}</span>
          <span v-if="c.iceNumber">{{ m.mobile_customers_ice_1nd15() }} {{ c.iceNumber }}</span>
          <span v-if="c.contactName">{{ m.mobile_customers_contact_2agqn() }} {{ c.contactName }}</span>
        </div>
        <div class="item-actions">
          <button @click="startEdit(c)">{{ m.admin_edit() }}</button>
          <button @click="remove(c)" class="danger">{{ m.mobile_customers_archive_1jgdd() }}</button>
        </div>
      </li>
    </ul>
    <p v-if="!store.loading && !filtered.length" class="empty-state">{{ m.mobile_empty_customers() }}</p>

    <!-- Edit modal -->
    <div v-if="editing" class="modal-overlay" @click.self="editing = null">
      <div class="modal">
        <h3>{{ m.mobile_customers_modifier_le_client_1hdlv() }}</h3>
        <input v-model="editForm.companyName" :placeholder="m.mobile_customers_company_name_pdgzb()" />
        <input v-model="editForm.contactName" :placeholder="m.mobile_customers_contact_name_pa5b5()" />
        <input v-model="editForm.phone" :placeholder="m.admin_phone()" />
        <input v-model="editForm.email" :placeholder="m.admin_email()" />
        <input v-model="editForm.iceNumber" :placeholder="m.mobile_customers_ice_number_1mfvs()" />
        <div class="modal-actions">
          <button @click="saveEdit">{{ m.admin_save() }}</button>
          <button @click="editing = null">{{ m.admin_annuler() }}</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useCustomerStore } from '../stores/customers'
import { m } from '../lib/messages.js'
const store = useCustomerStore()
const q = ref('')
const showAdd = ref(false)
const msg = ref('')
const editing = ref(null)

const form = ref({
  partyType: 'enterprise', companyName: '', firstName: '', lastName: '',
  contactName: '', phone: '', email: '', iceNumber: '',
})

const editForm = ref({})

const filtered = computed(() => {
  const term = q.value.toLowerCase()
  if (!term) return store.customers
  return store.customers.filter(c =>
    (c.companyName + ' ' + (c.phone || '') + ' ' + (c.iceNumber || '') + ' ' + (c.contactName || '')).toLowerCase().includes(term))
})

onMounted(() => store.fetchAll())

async function load() { await store.fetchAll() }

async function addCustomer() {
  try {
    await store.create(form.value)
    msg.value = m.mobile_customer_created()
    form.value = { partyType: 'enterprise', companyName: '', firstName: '', lastName: '', contactName: '', phone: '', email: '', iceNumber: '' }
    showAdd.value = false
  } catch (e) {
    msg.value = m.mobile_error_prefix({ error: e.message })
  }
}

function startEdit(c) {
  editing.value = c
  editForm.value = {
    companyName: c.companyName, contactName: c.contactName || '',
    phone: c.phone || '', email: c.email || '', iceNumber: c.iceNumber || '',
  }
}

async function saveEdit() {
  try {
    await store.update(editing.value.id, { ...editForm.value, baseUpdatedAt: editing.value.updatedAt })
    editing.value = null
  } catch (e) {
    alert(m.mobile_error_prefix({ error: e.message }))
  }
}

async function remove(c) {
  if (!confirm(m.mobile_customer_archive_confirm())) return
  try { await store.archive(c.id, c.updatedAt) } catch (e) { alert(m.mobile_error_prefix({ error: e.message })) }
}
</script>

<style scoped>
.toolbar { display: flex; gap: 8px; margin-bottom: 12px; flex-wrap: wrap; }
.toolbar input { flex: 1; min-width: 150px; padding: 8px; }
.form-card { background: #f5f5f5; padding: 12px; border-radius: 8px; margin-bottom: 12px; }
.form-card input, .form-card select { display: block; width: 100%; margin: 4px 0; padding: 8px; }
.item-list { list-style: none; padding: 0; }
.item { border: 1px solid #ddd; border-radius: 8px; padding: 12px; margin-bottom: 8px; }
.item-header { display: flex; justify-content: space-between; align-items: center; }
.item-details { display: flex; gap: 12px; flex-wrap: wrap; font-size: 0.9em; color: #666; margin: 4px 0; }
.item-actions { display: flex; gap: 6px; margin-top: 8px; }
.badge { padding: 2px 8px; border-radius: 12px; font-size: 0.8em; background: #e3f2fd; color: #1565c0; }
.msg { color: green; }
.error { color: red; }
.modal-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 200; }
.modal { background: #fff; padding: 20px; border-radius: 8px; width: 90%; max-width: 400px; }
.modal input { display: block; width: 100%; margin: 4px 0; padding: 8px; }
.modal-actions { display: flex; gap: 8px; margin-top: 12px; }
.danger { color: red; }
</style>