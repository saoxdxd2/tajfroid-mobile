<template>
  <div class="view">
    <h1>{{ m.mobile_finance_finance_1uyp6() }}</h1>
    <div class="tabs">
      <button v-for="t in tabs" :key="t.id" :class="{ active: tab === t.id }" @click="tab = t.id">{{ t.label }}</button>
    </div>

    <p v-if="store.error" class="error">{{ store.error }}</p>

    <!-- Overview -->
    <div v-if="tab === 'Overview'">
      <p v-if="store.loading && !summary">{{ m.admin_products_chargement() }}</p>
      <template v-if="summary">
        <div class="cards">
          <div class="card in"><span>{{ m.mobile_finance_entrees_d_argent_2xqzq() }}</span><strong>{{ summary.inflow }} DH</strong></div>
          <div class="card out"><span>{{ m.mobile_finance_sorties_d_argent_1xvv6() }}</span><strong>{{ summary.outflow }} DH</strong></div>
          <div class="card net"><span>{{ m.mobile_finance_net_14jjp() }}</span><strong>{{ summary.net }} DH</strong></div>
        </div>
        <h3>{{ m.mobile_finance_debiteurs_3ez4m() }} {{ summary.totalOutstanding }} DH</h3>
        <ul class="list">
          <li v-for="d in summary.debtors" :key="d.customerId" class="row">
            <strong>{{ d.companyName }}</strong>
            <span class="due">{{ d.outstanding }} DH</span>
          </li>
        </ul>
        <p v-if="!summary.debtors.length" class="empty-state">{{ m.mobile_empty_finance_debtors() }}</p>

        <h3>{{ m.mobile_finance_cheques_a_echeance_1hmlf() }}</h3>
        <ul class="list">
          <li v-for="c in summary.upcomingChecks" :key="c.id" class="row">
            <span>{{ c.direction === 'Incoming' ? '📥' : '📤' }} #{{ c.checkNumber }} — {{ c.partyName }}</span>
            <span>{{ c.amount }} {{ m.mobile_finance_dh_1ncpu() }} {{ formatDate(c.dueDate) }}</span>
          </li>
        </ul>
        <p v-if="!summary.upcomingChecks.length" class="empty-state">{{ m.mobile_empty_finance_checks_due() }}</p>
      </template>
    </div>

    <!-- Checks -->
    <div v-if="tab === 'Checks'">
      <div class="toolbar">
        <button @click="showCheck = !showCheck">{{ showCheck ? m.mobile_cancel() : m.mobile_finance_new_check_short() }}</button>
        <button @click="refreshChecks">{{ m.dealer_refresh() }}</button>
      </div>
      <div v-if="showCheck" class="form-card">
        <h3>{{ m.mobile_finance_nouveau_cheque_m1nid() }}</h3>
        <label>{{ m.mobile_finance_sens_1nd4y() }}</label>
        <select v-model="checkForm.direction">
          <option value="Incoming">{{ m.mobile_finance_recu_client_9xtgr() }}</option>
          <option value="Outgoing">{{ m.mobile_finance_emis_fournisseur_1xn53() }}</option>
        </select>
        <label>{{ m.mobile_finance_client_fournisseur_fucpt() }}</label>
        <select v-if="checkForm.direction === 'Incoming'" v-model="checkForm.customerId">
          <option value="">{{ m.mobile_finance_choisir_un_client_mpc0n() }}</option>
          <option v-for="c in customers.customers" :key="c.id" :value="c.id">{{ c.companyName }}</option>
        </select>
        <select v-else v-model="checkForm.supplierId">
          <option value="">{{ m.mobile_purchases_select_supplier() }}</option>
          <option v-for="s in suppliers.suppliers" :key="s.id" :value="s.id">{{ s.companyName }}</option>
        </select>
        <label>{{ m.mobile_finance_numero_de_cheque_1gjdg() }}</label>
        <input v-model="checkForm.checkNumber" placeholder="123456" />
        <label>{{ m.mobile_finance_montant_dh_1oh77() }}</label>
        <input v-model="checkForm.amount" type="number" step="0.01" />
        <label>{{ m.dealer_due_date() }}</label>
        <input v-model="checkForm.dueDate" type="date" />
        <label>{{ m.mobile_finance_banque_4gs98() }}</label>
        <input v-model="checkForm.bank" :placeholder="m.mobile_finance_banque_4gs98()" />
        <label>{{ m.mobile_sales_notes() }}</label>
        <input v-model="checkForm.notes" :placeholder="m.mobile_sales_notes()" />
        <button @click="addCheck">{{ m.mobile_finance_enregistrer_le_cheque_1dds2() }}</button>
        <p v-if="msg" class="error">{{ msg }}</p>
      </div>
      <ul class="list">
        <li v-for="c in store.checks" :key="c.id" class="block">
          <div class="row">
            <strong>{{ c.direction === 'Incoming' ? '📥' : '📤' }} #{{ c.checkNumber }} — {{ c.partyName }}</strong>
            <span class="badge" :class="c.status.toLowerCase()">{{ checkStatusFr(c.status) }}</span>
          </div>
          <div class="row muted">
            <span>{{ c.amount }} {{ m.mobile_finance_dh_echeance_2h2p3() }} {{ formatDate(c.dueDate) }}</span>
            <span v-if="c.bank">{{ c.bank }}</span>
          </div>
          <div class="row actions">
            <button v-if="c.status === 'Pending'" @click="move(c, 'Deposited')">{{ m.mobile_finance_deposer_oofu4() }}</button>
            <button v-if="c.status === 'Pending' || c.status === 'Deposited'" @click="move(c, 'Cleared')">{{ m.mobile_finance_encaisse_1pgg6() }}</button>
            <button v-if="c.status === 'Deposited'" @click="move(c, 'Bounced')" class="danger">{{ m.mobile_finance_rejete_equao() }}</button>
            <button v-if="c.status === 'Pending' || c.status === 'Bounced'" @click="move(c, 'Cancelled')" class="danger">{{ m.admin_annuler() }}</button>
          </div>
        </li>
      </ul>
      <p v-if="!store.checks.length" class="empty-state">{{ m.mobile_empty_finance_checks() }}</p>
    </div>

    <!-- Expenses -->
    <div v-if="tab === 'Expenses'">
      <div class="toolbar">
        <button @click="showExpense = !showExpense">{{ showExpense ? m.mobile_cancel() : m.mobile_finance_new_expense_short() }}</button>
        <button @click="store.fetchExpenses()">{{ m.dealer_refresh() }}</button>
      </div>
      <div v-if="showExpense" class="form-card">
        <h3>{{ m.mobile_finance_nouvelle_depense_1ahki() }}</h3>
        <label>{{ m.catalog_category_chip() }}</label>
        <select v-model="expenseForm.category">
          <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.label }}</option>
        </select>
        <label>{{ m.admin_promotions_description() }}</label>
        <input v-model="expenseForm.description" :placeholder="m.mobile_finance_ce_qui_a_ete_paye_1hg9t()" />
        <label>{{ m.mobile_finance_montant_dh_1oh77() }}</label>
        <input v-model="expenseForm.amount" type="number" step="0.01" />
        <label>{{ m.mobile_finance_reference_vide_auto_s71hp() }}</label>
        <input v-model="expenseForm.reference" placeholder="EXP-26-01" />
        <button @click="addExpense">{{ m.mobile_finance_enregistrer_la_depense_1ukjy() }}</button>
        <p v-if="msg" class="error">{{ msg }}</p>
      </div>
      <ul class="list">
        <li v-for="e in store.expenses" :key="e.id" class="row">
          <div>
            <strong>{{ e.description }}</strong>
            <div class="muted">{{ e.reference }} · {{ e.category }} · {{ formatDate(e.createdAt) }}</div>
          </div>
          <div class="right">
            <strong>{{ e.amount }} DH</strong>
            <button @click="removeExpense(e)" class="danger small">{{ m.web_admin_archiver_1i8ga() }}</button>
          </div>
        </li>
      </ul>
      <p v-if="!store.expenses.length" class="empty-state">{{ m.mobile_empty_finance_expenses() }}</p>
    </div>

    <!-- Journal -->
    <div v-if="tab === 'Journal'">
      <div class="toolbar"><button @click="store.fetchJournal()">{{ m.dealer_refresh() }}</button></div>
      <ul class="list">
        <li v-for="e in store.journal" :key="e.id" class="row">
          <div>
            <strong>{{ e.transactionType }}</strong>
            <div class="muted">{{ e.description }} · {{ e.referenceId }}</div>
          </div>
          <div class="right">
            <span :class="Number(e.amount) >= 0 ? 'in-text' : 'out-text'">{{ e.amount }} DH</span>
            <div class="muted">{{ formatDate(e.createdAt) }}</div>
          </div>
        </li>
      </ul>
      <p v-if="!store.journal.length" class="empty-state">{{ m.mobile_empty_finance_journal() }}</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useFinanceStore } from '../stores/finance'
import { useCustomerStore } from '../stores/customers'
import { useSupplierStore } from '../stores/suppliers'
import { m } from '../lib/messages.js'
const store = useFinanceStore()
const customers = useCustomerStore()
const suppliers = useSupplierStore()
const tabs = [
  { id: 'Overview', label: 'Vue d’ensemble' },
  { id: 'Checks', label: 'Chèques' },
  { id: 'Expenses', label: 'Dépenses' },
  { id: 'Journal', label: 'Journal' },
]
const tab = ref('Overview')
const summary = computed(() => store.summary)
const msg = ref('')
const showCheck = ref(false)
const showExpense = ref(false)
const categories = [
  { id: 'Salary', label: 'Salaire' },
  { id: 'Utilities', label: 'Charges' },
  { id: 'Rent', label: 'Loyer' },
  { id: 'Equipment', label: 'Équipement' },
  { id: 'Marketing', label: 'Marketing' },
  { id: 'Travel', label: 'Déplacement' },
  { id: 'Tax', label: 'Impôt' },
  { id: 'Other', label: 'Autre' },
]

const checkForm = ref({
  direction: 'Incoming', customerId: '', supplierId: '', checkNumber: '',
  amount: '', dueDate: '', bank: '', notes: '',
})
const expenseForm = ref({ category: 'Other', description: '', amount: '', reference: '' })

onMounted(async () => {
  await Promise.all([
    store.fetchSummary(), store.fetchChecks(), store.fetchExpenses(),
    store.fetchJournal(), customers.fetchAll(), suppliers.fetchAll(),
  ])
})

watch(tab, (t) => {
  if (t === 'Overview') store.fetchSummary()
  if (t === 'Checks') store.fetchChecks()
  if (t === 'Expenses') store.fetchExpenses()
  if (t === 'Journal') store.fetchJournal()
})

function checkStatusFr(status) {
  return {
    Pending: m.mobile_check_status_pending(),
    Deposited: m.mobile_check_status_deposited(),
    Cleared: m.mobile_check_status_cleared(),
    Bounced: m.mobile_check_status_bounced(),
    Cancelled: m.mobile_check_status_cancelled(),
  }[status] || status
}

function categoryFr(category) {
  return categories.find(c => c.id === category)?.label || category
}

function formatDate(ts) {
  const n = Number(ts)
  return n ? new Date(n * 1000).toLocaleDateString() : ''
}

async function refreshChecks() { await store.fetchChecks() }

async function addCheck() {
  msg.value = ''
  try {
    const payload = { ...checkForm.value }
    if (payload.dueDate) {
      payload.dueDate = Math.floor(new Date(payload.dueDate + 'T12:00:00').getTime() / 1000)
    }
    if (payload.direction === 'Incoming') delete payload.supplierId
    else delete payload.customerId
    await store.createCheck(payload)
    showCheck.value = false
    checkForm.value = {
      direction: 'Incoming', customerId: '', supplierId: '', checkNumber: '',
      amount: '', dueDate: '', bank: '', notes: '',
    }
    await store.fetchSummary()
  } catch (e) {
    msg.value = e.message
  }
}

async function move(check, status) {
  if (!confirm(m.mobile_check_move_confirm({ number: check.checkNumber, status: checkStatusFr(status) }))) return
  try {
    await store.setCheckStatus(check.id, status, check.updatedAt)
  } catch (e) {
    if (e.conflict) alert(m.mobile_check_conflict())
    else alert(e.message)
    await store.fetchChecks()
  }
}

async function addExpense() {
  msg.value = ''
  try {
    await store.createExpense({ ...expenseForm.value })
    showExpense.value = false
    expenseForm.value = { category: 'Other', description: '', amount: '', reference: '' }
  } catch (e) {
    msg.value = e.message
  }
}

async function removeExpense(exp) {
  if (!confirm(m.mobile_expense_archive_confirm())) return
  try { await store.archiveExpense(exp.id, exp.updatedAt) } catch (e) { alert(e.message) }
}
</script>

<style scoped>
.tabs { display: flex; gap: 6px; margin-bottom: 12px; overflow-x: auto; }
.tabs button { flex: 1; padding: 8px 10px; white-space: nowrap; border-radius: 8px; }
.tabs button.active { background: #1f3a5f; color: #fff; border-color: #1f3a5f; }
.cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 14px; }
.card { border-radius: 10px; padding: 10px; text-align: center; background: #f5f5f5; color: #333; }
.card span { display: block; font-size: 0.75em; color: #666; }
.card.in strong { color: #2e7d32; }
.card.out strong { color: #c62828; }
.card.net { background: #1f3a5f; color: #fff; }
.card.net span { color: #cfd8dc; }
.toolbar { display: flex; gap: 8px; margin-bottom: 10px; flex-wrap: wrap; }
.list { list-style: none; padding: 0; }
.row { display: flex; justify-content: space-between; align-items: center; gap: 8px; border-bottom: 1px solid #eee; padding: 8px 0; }
.block { border: 1px solid #ddd; border-radius: 8px; padding: 10px; margin-bottom: 8px; }
.actions { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px; }
.actions button { font-size: 0.8em; }
.badge { padding: 2px 8px; border-radius: 12px; font-size: 0.75em; background: #eee; color: #333; }
.badge.pending { background: #fff3e0; color: #ef6c00; }
.badge.deposited { background: #e3f2fd; color: #1565c0; }
.badge.cleared { background: #e8f5e9; color: #2e7d32; }
.badge.bounced { background: #ffebee; color: #c62828; }
.badge.cancelled { background: #f5f5f5; color: #9e9e9e; }
.form-card { background: #f5f5f5; color: #333; padding: 12px; border-radius: 8px; margin-bottom: 12px; }
.form-card label { display: block; font-size: 0.85em; margin-top: 8px; }
.form-card input, .form-card select { display: block; width: 100%; margin: 4px 0; padding: 8px; }
.right { text-align: right; }
.in-text { color: #2e7d32; font-weight: bold; }
.out-text { color: #c62828; font-weight: bold; }
.due { color: #c62828; font-weight: bold; }
.small { padding: 2px 6px; font-size: 0.8em; }
.danger { color: #c62828; }
.error { color: #c62828; }
.muted { color: #888; font-size: 0.9em; }
</style>
