<template>
  <div class="view">
    <div class="topbar">
      <button @click="$router.push('/sales')">{{ m.mobile_invoicedetail_ventes_3lzhn() }}</button>
      <button @click="load" :disabled="busy">{{ m.dealer_refresh() }}</button>
    </div>

    <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    <p v-if="store.error" class="error">{{ store.error }}</p>
    <p v-if="store.loading && !inv">{{ m.admin_products_chargement() }}</p>

    <template v-if="inv">
      <div class="card">
        <div class="header-row">
          <h1>{{ inv.invoiceNumber }}</h1>
          <span class="badge" :class="stateClass(inv.state)">{{ stateFr(inv.state) }}</span>
        </div>
        <p class="muted">{{ inv.customerName || m.mobile_sales_walk_in() }}</p>
        <p v-if="inv.dueDate" class="muted">{{ m.mobile_invoicedetail_echeance_oe43k() }} {{ formatDate(inv.dueDate) }}</p>
        <p v-if="inv.notes">{{ inv.notes }}</p>
        <div class="totals">
          <div><span>{{ m.dealer_total() }}</span><strong>{{ formatSafeMoney(inv.totalAmount) }} DH</strong></div>
          <div><span>{{ m.mobile_invoicedetail_paye_1nd5t() }}</span><strong>{{ formatSafeMoney(inv.paidAmount) }} DH</strong></div>
          <div :class="{ due: Number(inv.balance) > 0 }"><span>{{ m.mobile_sales_due() }}</span><strong>{{ formatSafeMoney(inv.balance) }} DH</strong></div>
        </div>
      </div>

      <h3>{{ m.admin_quotes_articles() }}</h3>
      <ul class="line-list">
        <li v-for="it in inv.items" :key="it.id" class="line">
          <div class="line-main">
            <strong>{{ it.productName || it.productSku }}</strong>
            <span class="muted">{{ it.productSku }}</span>
          </div>
          <div class="line-meta">
            <span>{{ it.quantity }} × {{ formatSafeMoney(it.unitPrice) }} {{ m.mobile_invoicedetail_dh_tva_1q9az() }} {{ formatSafeMoney(it.vatRate) }} %)</span>
            <span>{{ lineTotal(it) }} DH</span>
          </div>
          <div class="line-meta muted">
            <span>{{ m.mobile_invoicedetail_garantie_fzimf() }} {{ it.warrantyMonths }} mois</span>
            <button v-if="inv.state === 'Draft'" @click="removeItem(it.id)" :disabled="busy" class="danger small">{{ m.admin_delete() }}</button>
          </div>
        </li>
      </ul>

      <div v-if="inv.state === 'Draft'" class="form-card">
        <h3>{{ m.mobile_invoicedetail_ajouter_un_article_16ebz() }}</h3>
        <label>{{ m.mobile_invoicedetail_produit_16n0q() }}</label>
        <select v-model="itemForm.productSku" @change="fillFromProduct" :disabled="busy">
          <option value="">{{ m.mobile_invoicedetail_choisir_un_produit_m67a4() }}</option>
          <option v-for="p in activeProducts" :key="p.sku" :value="p.sku">
            {{ p.sku }} — {{ p.name }} ({{ p.effectivePrice }} {{ m.mobile_invoicedetail_dh_stock_q3sdk() }} {{ p.stock }})
          </option>
        </select>
        <label>{{ m.dealer_quantity() }}</label>
        <input v-model="itemForm.quantity" type="number" inputmode="numeric" min="1" step="1" maxlength="7" :disabled="busy" />
        <label>{{ m.mobile_invoicedetail_prix_unitaire_ht_dh_s4vyz() }}</label>
        <input v-model="itemForm.unitPrice" type="text" inputmode="decimal" maxlength="16" :disabled="busy" />
        <label>{{ m.mobile_invoicedetail_tva_154j2() }}</label>
        <input v-model="itemForm.vatRate" type="text" inputmode="decimal" maxlength="6" :disabled="busy" />
        <label>{{ m.mobile_invoicedetail_garantie_mois_w6zeu() }}</label>
        <input v-model="itemForm.warrantyMonths" type="number" inputmode="numeric" min="0" step="1" maxlength="4" :disabled="busy" />
        <label>{{ m.mobile_invoicedetail_designation_personnalisee_facultatif_nu378() }}</label>
        <input v-model="itemForm.descriptionOverride" maxlength="500" :placeholder="m.mobile_invoicedetail_affichee_sur_la_facture_1ud6x()" :disabled="busy" />
        <button @click="addItem" :disabled="busy || !itemForm.productSku">{{ m.mobile_invoicedetail_ajouter_a_la_facture_1xzw8() }}</button>
        <p v-if="itemMsg" class="error" role="alert">{{ itemMsg }}</p>
      </div>

      <div class="actions">
        <button v-if="inv.state === 'Draft'" @click="act('validate')" :disabled="busy" class="primary">{{ m.mobile_invoicedetail_valider_la_facture_1lnih() }}</button>
        <button v-if="inv.state === 'Validated'" @click="act('issue')" :disabled="busy">{{ m.mobile_invoicedetail_marquer_comme_emise_1ovst() }}</button>
        <button v-if="canPay" @click="showPay = !showPay" :disabled="busy">{{ showPay ? m.mobile_invoice_cancel_payment() : m.mobile_invoicedetail_enregistrer_un_reglement_lvd1u() }}</button>
        <button v-if="inv.state !== 'Archived'" @click="archive" :disabled="busy" class="danger">{{ m.web_admin_archiver_1i8ga() }}</button>
      </div>
      <p v-if="actionMsg" class="error" role="alert">{{ actionMsg }}</p>

      <div v-if="showPay" class="form-card">
        <h3>{{ m.mobile_invoicedetail_enregistrer_un_reglement_lvd1u() }}</h3>
        <label>{{ m.mobile_invoicedetail_mode_1ncxa() }}</label>
        <select v-model="payForm.method" :disabled="busy">
          <option value="Cash">{{ m.mobile_invoicedetail_especes_146pm() }}</option>
          <option value="Check">{{ m.mobile_invoicedetail_cheque_9dxgn() }}</option>
          <option value="Bank Transfer">{{ m.mobile_invoicedetail_virement_bancaire_1o9oi() }}</option>
        </select>
        <label>{{ m.mobile_finance_montant_dh_1oh77() }}</label>
        <input v-model="payForm.amount" type="text" inputmode="decimal" maxlength="16" :disabled="busy" />
        <label v-if="payForm.method === 'Check'">{{ m.mobile_invoicedetail_cheque_recu_enregistre_m4k07() }}</label>
        <select v-if="payForm.method === 'Check'" v-model="payForm.checkId" @change="pickCheck" :disabled="busy">
          <option value="">{{ m.mobile_invoicedetail_choisir_un_cheque_qf7mb() }}</option>
          <option v-for="c in incomingChecks" :key="c.id" :value="c.id">
            #{{ c.checkNumber }} — {{ c.partyName }} — {{ c.amount }} {{ m.mobile_invoicedetail_dh_1ncpt() }}{{ c.status }})
          </option>
        </select>
        <p v-if="payForm.method === 'Check' && !incomingChecks.length" class="muted">
          {{ m.mobile_invoicedetail_enregistrez_d_abord_le_cheque_10ik9() }}
        </p>
        <label>{{ m.mobile_sales_notes() }}</label>
        <input v-model="payForm.notes" maxlength="500" :placeholder="m.mobile_sales_notes()" :disabled="busy" />
        <button @click="registerPayment" :disabled="busy" class="primary">{{ m.mobile_invoicedetail_enregistrer_le_reglement_m0422() }}</button>
        <p v-if="payMsg" class="error" role="alert">{{ payMsg }}</p>
      </div>

      <h3>{{ m.mobile_invoicedetail_reglements_7juvk() }}</h3>
      <ul class="line-list">
        <li v-for="p in inv.payments" :key="p.id" class="line">
          <div class="line-main">
            <strong>{{ p.method }}</strong>
            <span>{{ formatSafeMoney(p.amount) }} DH</span>
          </div>
          <div class="line-meta muted">
            <span v-if="p.reference">{{ m.mobile_invoicedetail_ref_1nda9() }} {{ p.reference }}</span>
            <span v-if="p.notes">{{ p.notes }}</span>
            <span>{{ formatDate(p.createdAt) }}</span>
          </div>
        </li>
      </ul>
      <p v-if="!inv.payments.length" class="muted">{{ m.mobile_invoicedetail_aucun_reglement_enregistre_1yox6() }}</p>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useSalesStore } from '../stores/sales'
import { useInventoryStore } from '../stores/inventory'
import { useFinanceStore } from '../stores/finance'
import { parseSafeStock, parseSafeMoney, formatSafeMoney } from '../lib/validation'
import { m, friendlyMessage } from '../lib/messages.js'

const route = useRoute()
const router = useRouter()
const store = useSalesStore()
const inventory = useInventoryStore()
const finance = useFinanceStore()
const inv = computed(() => store.current)
const itemMsg = ref('')
const actionMsg = ref('')
const payMsg = ref('')
const notice = ref('')
const busy = ref(false)
const showPay = ref(false)

const itemForm = ref({
  productSku: '', quantity: 1, unitPrice: '', vatRate: '20',
  warrantyMonths: 12, descriptionOverride: '',
})
const payForm = ref({ method: 'Cash', amount: '', checkId: '', reference: '', notes: '' })

// Unpriced imported stock must never enter an invoice, even if it is active.
const activeProducts = computed(() => inventory.products.filter(p => p.active && p.priced))
const incomingChecks = computed(() =>
  finance.checks.filter(c =>
    c.direction === 'Incoming' &&
    ['Pending', 'Deposited', 'Cleared'].includes(c.status) &&
    (!inv.value || !c.customerId || c.customerId === inv.value.customerId)))
const canPay = computed(() =>
  inv.value && (inv.value.state === 'Validated' || inv.value.state === 'Issued'))

onMounted(load)

async function load() {
  await Promise.all([store.fetchInvoice(route.params.id), inventory.fetchProducts(), finance.fetchChecks()])
  if (inv.value) payForm.value.amount = inv.value.balance
}

// One lock for every mutation on this screen: a second tap cannot replay a
// queued item/payment or validate the same invoice twice.
async function withBusy(task) {
  if (busy.value) return
  busy.value = true
  try {
    await task()
  } finally {
    busy.value = false
  }
}

function lineTotal(it) {
  const qty = Number(it.quantity)
  const price = Number(it.unitPrice)
  const vat = Number(it.vatRate)
  if (![qty, price, vat].every(Number.isFinite)) return formatSafeMoney(null)
  return formatSafeMoney(qty * price * (1 + vat / 100))
}

function formatDate(ts) {
  if (!ts) return ''
  const n = Number(ts)
  if (!n) return ''
  return new Date(n * 1000).toLocaleDateString()
}

function stateClass(state) {
  return {
    Draft: 'draft', Validated: 'validated', Issued: 'issued', Paid: 'paid', Archived: 'archived',
  }[state] || ''
}

function stateFr(state) {
  return {
    Draft: m.mobile_inventory_status_draft(),
    Validated: m.mobile_status_validated(),
    Issued: m.mobile_status_issued(),
    Paid: m.mobile_status_paid(),
    Archived: m.mobile_status_archived(),
    Converted: m.mobile_status_converted(),
    Cancelled: m.mobile_status_cancelled(),
  }[state] || state
}

function fillFromProduct() {
  const p = activeProducts.value.find(x => x.sku === itemForm.value.productSku)
  if (!p) return
  itemForm.value.unitPrice = p.effectivePrice || p.salePrice
  itemForm.value.vatRate = p.vatRate
}

async function addItem() {
  if (busy.value) return
  itemMsg.value = ''
  notice.value = ''
  if (itemForm.value.productSku && !activeProducts.value.some(p => p.sku === itemForm.value.productSku)) {
    itemMsg.value = 'Ce produit doit être tarifé avant d’être vendu.'
    return
  }
  await withBusy(async () => {
    try {
      const item = {
        productSku: itemForm.value.productSku,
        quantity: parseSafeStock(itemForm.value.quantity, { field: m.mobile_field_quantity(), min: 1, max: 100000, required: true }),
        unitPrice: parseSafeMoney(itemForm.value.unitPrice, { field: m.mobile_field_unit_price(), max: 1000000000 }),
        vatRate: parseSafeMoney(itemForm.value.vatRate, { field: m.mobile_field_vat_rate(), fallback: '20', max: 100 }),
        warrantyMonths: parseSafeStock(itemForm.value.warrantyMonths, { field: m.mobile_field_warranty(), max: 600 }),
        descriptionOverride: itemForm.value.descriptionOverride,
      }
      const result = await store.addItem(route.params.id, item)
      itemForm.value = {
        productSku: '', quantity: 1, unitPrice: '', vatRate: '20',
        warrantyMonths: 12, descriptionOverride: '',
      }
      if (result?.queued) notice.value = m.mobile_saved_offline()
    } catch (e) {
      itemMsg.value = friendlyMessage(e)
    }
  })
}

async function removeItem(id) {
  if (busy.value || !confirm(m.mobile_line_delete_confirm())) return
  actionMsg.value = ''
  notice.value = ''
  await withBusy(async () => {
    try {
      await store.removeItem(route.params.id, id, inv.value?.updatedAt)
    } catch (e) {
      actionMsg.value = e.conflict ? m.mobile_conflict() : friendlyMessage(e)
    }
  })
}

async function act(name) {
  if (busy.value) return
  actionMsg.value = ''
  notice.value = ''
  await withBusy(async () => {
    try {
      await store.action(route.params.id, name)
    } catch (e) {
      actionMsg.value = friendlyMessage(e)
    }
  })
}

async function archive() {
  if (busy.value || !confirm(m.mobile_invoice_archive_confirm())) return
  actionMsg.value = ''
  await withBusy(async () => {
    try {
      await store.archive(route.params.id, inv.value?.updatedAt)
      router.replace('/sales')
    } catch (e) {
      actionMsg.value = friendlyMessage(e)
    }
  })
}

function pickCheck() {
  const check = finance.checks.find(c => c.id === payForm.value.checkId)
  if (!check) return
  payForm.value.amount = check.amount
  payForm.value.reference = check.checkNumber
}

async function registerPayment() {
  if (busy.value) return
  payMsg.value = ''
  notice.value = ''
  await withBusy(async () => {
    try {
      const result = await store.pay({
        invoiceId: route.params.id,
        ...payForm.value,
        amount: parseSafeMoney(payForm.value.amount, { field: m.mobile_field_amount(), required: true, max: 1000000000 }),
        notes: payForm.value.notes,
      })
      showPay.value = false
      payForm.value = { method: 'Cash', amount: '', checkId: '', reference: '', notes: '' }
      if (result?.queued) notice.value = m.mobile_saved_offline()
      await finance.fetchChecks()
    } catch (e) {
      payMsg.value = friendlyMessage(e)
    }
  })
}
</script>

<style scoped>
.topbar { display: flex; justify-content: space-between; margin-bottom: 12px; }
.topbar button:disabled { opacity: 0.5; }
.notice { color: #1b5e20; background: #e8f5e9; border: 1px solid #a5d6a7; border-radius: 8px; padding: 8px; font-size: 14px; }
.card { border: 1px solid #ddd; border-radius: 10px; padding: 14px; margin-bottom: 14px; }
.header-row { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.header-row h1 { font-size: 1.25em; margin: 0; }
.totals { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 12px; }
.totals div { background: #f5f5f5; color: #333; border-radius: 8px; padding: 8px; text-align: center; }
.totals span { display: block; font-size: 0.75em; color: #666; }
.totals strong { font-size: 1em; }
.totals div.due strong { color: #c62828; }
.line-list { list-style: none; padding: 0; }
.line { border: 1px solid #ddd; border-radius: 8px; padding: 10px; margin-bottom: 8px; }
.line-main { display: flex; justify-content: space-between; gap: 8px; }
.line-meta { display: flex; justify-content: space-between; gap: 8px; font-size: 0.85em; margin-top: 4px; }
.form-card { background: #f5f5f5; color: #333; padding: 12px; border-radius: 8px; margin: 12px 0; }
.form-card label { display: block; font-size: 0.85em; margin-top: 8px; }
.form-card input, .form-card select { display: block; width: 100%; margin: 4px 0; padding: 8px; }
.form-card button:disabled, .actions button:disabled, .line button:disabled { opacity: 0.5; }
.actions { display: flex; gap: 8px; flex-wrap: wrap; margin: 12px 0; }
.actions button { flex: 1; min-width: 130px; }
.primary { background: #1f3a5f; color: #fff; border: none; padding: 10px; border-radius: 6px; }
.danger { color: #c62828; }
.small { padding: 2px 6px; font-size: 0.8em; }
.badge { padding: 2px 8px; border-radius: 12px; font-size: 0.8em; background: #eee; color: #333; }
.badge.draft { background: #eceff1; color: #455a64; }
.badge.validated { background: #fff3e0; color: #ef6c00; }
.badge.issued { background: #e3f2fd; color: #1565c0; }
.badge.paid { background: #e8f5e9; color: #2e7d32; }
.badge.archived { background: #f5f5f5; color: #9e9e9e; }
.muted { color: #888; }
.error { color: #c62828; }
</style>
