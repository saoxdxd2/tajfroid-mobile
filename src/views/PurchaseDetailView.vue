<template>
  <div class="view">
    <div class="topbar">
      <button @click="$router.push('/purchases')">{{ m.mobile_purchasedetail_achats_idt7j() }}</button>
      <button @click="load" :disabled="busy">{{ m.dealer_refresh() }}</button>
    </div>

    <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    <p v-if="store.error" class="error">{{ store.error }}</p>
    <p v-if="store.loading && !purchase">{{ m.admin_products_chargement() }}</p>

    <template v-if="purchase">
      <div class="card">
        <div class="header-row">
          <h1>{{ purchase.reference }}</h1>
          <span class="badge" :class="purchase.state === 'Validated' ? 'validated' : 'draft'">
            {{ stateFr(purchase.state) }}
          </span>
        </div>
        <p class="muted">{{ purchase.supplierName || '—' }}</p>
        <p v-if="purchase.supplierInvoiceNo" class="muted">{{ m.mobile_purchasedetail_facture_fournisseur_12p41() }} {{ purchase.supplierInvoiceNo }}</p>
        <p v-if="purchase.purchaseDate" class="muted">{{ m.mobile_purchasedetail_date_1x43d() }} {{ formatDate(purchase.purchaseDate) }}</p>
        <div class="total-row">
          <span>{{ m.dealer_total() }}</span><strong>{{ formatSafeMoney(purchase.totalAmount) }} DH</strong>
        </div>
      </div>

      <h3>{{ m.admin_quotes_articles() }}</h3>
      <ul class="line-list">
        <li v-for="it in purchase.items" :key="it.id" class="line">
          <div class="line-main">
            <strong>{{ it.productName || it.productSku }}</strong>
            <span>{{ lineTotal(it) }} DH</span>
          </div>
          <div class="line-meta muted">
            <span>{{ it.quantity }} × {{ formatSafeMoney(it.unitCost) }} DH</span>
            <span>{{ it.productSku }}</span>
            <button v-if="purchase.state === 'Draft'" @click="removeItem(it.id)" :disabled="busy" class="danger small">{{ m.admin_delete() }}</button>
          </div>
        </li>
      </ul>

      <div v-if="purchase.state === 'Draft'" class="form-card">
        <h3>{{ m.mobile_invoicedetail_ajouter_un_article_16ebz() }}</h3>
        <label>{{ m.mobile_invoicedetail_produit_16n0q() }}</label>
        <select v-model="itemForm.productSku" @change="fillFromProduct" :disabled="busy">
          <option value="">{{ m.mobile_invoicedetail_choisir_un_produit_m67a4() }}</option>
          <option v-for="p in inventory.products" :key="p.sku" :value="p.sku">
            {{ p.sku }} — {{ p.name }} {{ m.mobile_purchasedetail_stock_plfxt() }} {{ p.stock }})
          </option>
        </select>
        <label>{{ m.dealer_quantity() }}</label>
        <input v-model="itemForm.quantity" type="number" inputmode="numeric" min="1" step="1" maxlength="7" :disabled="busy" />
        <label>{{ m.mobile_purchasedetail_cout_unitaire_dh_u6qak() }}</label>
        <input v-model="itemForm.unitCost" type="text" inputmode="decimal" maxlength="16" :disabled="busy" />
        <button @click="addItem" :disabled="busy || !itemForm.productSku">{{ m.mobile_purchasedetail_ajouter_la_ligne_18dt9() }}</button>
        <p v-if="itemMsg" class="error" role="alert">{{ itemMsg }}</p>
      </div>

      <div class="actions">
        <button v-if="purchase.state === 'Draft'" @click="validatePurchase" :disabled="busy" class="primary">{{ m.mobile_purchasedetail_valider_ajouter_au_stock_1645q() }}</button>
        <button v-if="purchase.state === 'Draft'" @click="deletePurchase" :disabled="busy" class="danger">{{ m.mobile_purchasedetail_supprimer_le_brouillon_u1o4y() }}</button>
      </div>
      <p v-if="actionMsg" class="error" role="alert">{{ actionMsg }}</p>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { usePurchaseStore } from '../stores/purchases'
import { useInventoryStore } from '../stores/inventory'
import { parseSafeStock, parseSafeMoney, formatSafeMoney } from '../lib/validation'
import { m, friendlyMessage } from '../lib/messages.js'

const route = useRoute()
const router = useRouter()
const store = usePurchaseStore()
const inventory = useInventoryStore()
const purchase = computed(() => store.current)
const itemMsg = ref('')
const actionMsg = ref('')
const notice = ref('')
const busy = ref(false)
const itemForm = ref({ productSku: '', quantity: 1, unitCost: '' })

onMounted(load)

async function load() {
  await Promise.all([store.fetchOne(route.params.id), inventory.fetchProducts()])
}

// Serialize every mutation: repeated taps must not queue the same line twice
// or validate a draft while a previous request is still in flight.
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
  const cost = Number(it.unitCost)
  if (!Number.isFinite(qty) || !Number.isFinite(cost)) return formatSafeMoney(null)
  return formatSafeMoney(qty * cost)
}

function formatDate(ts) {
  const n = Number(ts)
  return n ? new Date(n * 1000).toLocaleDateString() : ''
}

function fillFromProduct() {
  const p = inventory.products.find(x => x.sku === itemForm.value.productSku)
  if (p) itemForm.value.unitCost = p.purchasePrice
}

async function addItem() {
  if (busy.value) return
  itemMsg.value = ''
  notice.value = ''
  await withBusy(async () => {
    try {
      const result = await store.addItem(route.params.id, {
        productSku: itemForm.value.productSku,
        quantity: parseSafeStock(itemForm.value.quantity, { field: m.mobile_field_quantity(), min: 1, max: 100000, required: true }),
        unitCost: parseSafeMoney(itemForm.value.unitCost, { field: m.mobile_field_unit_cost(), max: 1000000000 }),
      })
      itemForm.value = { productSku: '', quantity: 1, unitCost: '' }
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
      await store.removeItem(route.params.id, id, purchase.value?.updatedAt)
    } catch (e) {
      actionMsg.value = e.conflict ? m.mobile_conflict() : friendlyMessage(e)
    }
  })
}

async function validatePurchase() {
  if (busy.value || !confirm(m.mobile_purchase_validate_confirm())) return
  actionMsg.value = ''
  await withBusy(async () => {
    try {
      await store.validate(route.params.id)
    } catch (e) {
      actionMsg.value = friendlyMessage(e)
    }
  })
}

async function deletePurchase() {
  if (busy.value || !confirm(m.mobile_purchase_draft_delete_confirm())) return
  actionMsg.value = ''
  await withBusy(async () => {
    try {
      await store.remove(route.params.id, purchase.value?.updatedAt)
      router.push('/purchases')
    } catch (e) {
      actionMsg.value = friendlyMessage(e)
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
.header-row h1 { font-size: 1.2em; margin: 0; }
.total-row { display: flex; justify-content: space-between; margin-top: 12px; padding-top: 10px; border-top: 1px solid #eee; }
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
.badge.validated { background: #e8f5e9; color: #2e7d32; }
.muted { color: #888; }
.error { color: #c62828; }
</style>
