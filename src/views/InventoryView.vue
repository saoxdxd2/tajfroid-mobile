<template>
  <div class="space-y-3">
    <!-- Header + Toolbar -->
    <div class="flex items-center justify-between gap-2">
      <div>
        <h1 class="text-xl font-bold text-slate-900 m-0">{{ m.mobile_inventory_inventaire_2f35m() }}</h1>
        <p class="text-xs text-slate-500 m-0">{{ store.products.length }} {{ m.mobile_inventory_ref_1mz90() }} {{ totalUnits }} {{ m.mobile_inventory_unites_1oweo() }}</p>
      </div>
      <div class="flex items-center gap-2">
        <button type="button" @click="load" class="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-semibold shadow-xs active:scale-95">
          {{ m.dealer_refresh() }}
        </button>
        <button type="button" @click="showAdd = !showAdd" class="px-3.5 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold shadow-xs active:scale-95">
          {{ showAdd ? m.mobile_close() : m.mobile_inventory_add_product_short() }}
        </button>
      </div>
    </div>

    <!-- Search + Quick Filter Chips -->
    <div class="space-y-2">
      <input
        v-model="q"
        type="search"
        :placeholder="m.mobile_inventory_rechercher_sku_nom_marque_categorie_1ost7()"
        class="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-white border border-slate-200 text-sm shadow-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
      />
      <div class="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          v-for="tab in filterTabs"
          :key="tab.id"
          type="button"
          @click="activeFilter = tab.id"
          class="shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border transition"
          :class="activeFilter === tab.id ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-600 border-slate-200'"
        >
          {{ tab.label }} ({{ tab.count }})
        </button>
      </div>
    </div>

    <!-- Toast -->
    <div v-if="msg" class="px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between"
         :class="msgError ? 'bg-rose-50 text-rose-800 border border-rose-200' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'"
         :role="msgError ? 'alert' : 'status'">
      <span>{{ msg }}</span>
      <button type="button" @click="msg = ''" class="text-xs underline ms-2">{{ m.mobile_dismiss() }}</button>
    </div>

    <!-- Add Product Card -->
    <div v-if="showAdd" class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
      <h3 class="text-sm font-bold text-slate-900">{{ m.mobile_inventory_nouveau_produit_er176() }}</h3>
      <input v-model="form.sku" maxlength="64" :placeholder="m.mobile_inventory_sku_code_modele_16l0b()" class="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
      <input v-model="form.name" maxlength="160" :placeholder="m.mobile_inventory_nom_du_produit_1ra50()" class="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
      <input v-model="form.description" maxlength="2000" :placeholder="m.admin_promotions_description()" class="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
      <div class="grid grid-cols-2 gap-2">
        <input v-model="form.salePrice" type="text" inputmode="decimal" maxlength="16" :placeholder="m.mobile_inventory_prix_de_vente_dh_1sx3w()" class="min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
        <input v-model="form.stock" type="number" inputmode="numeric" min="0" step="1" maxlength="9" :placeholder="m.mobile_inventory_qte_en_stock_iinqz()" class="min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
      </div>
      <div class="grid grid-cols-2 gap-2">
        <select v-model="form.category" class="min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm">
          <option value="">{{ m.mobile_inventory_categorie_1eki8() }}</option>
          <option v-for="c in store.categories" :key="c.id" :value="c.name">{{ c.name }}</option>
        </select>
        <select v-model="form.brand" class="min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm">
          <option value="">{{ m.mobile_inventory_marque_3e838() }}</option>
          <option v-for="b in store.brands" :key="b.id" :value="b.name">{{ b.name }}</option>
        </select>
      </div>
      <label class="flex items-center gap-2 text-xs font-medium text-slate-700">
        <input type="checkbox" v-model="form.active" class="w-4 h-4" /> {{ m.mobile_inventory_actif_dans_le_catalogue_1jb87() }}
      </label>
      <button type="button" @click="addProduct" :disabled="savingProduct" class="w-full min-h-[44px] rounded-xl bg-blue-700 text-white font-semibold text-sm disabled:opacity-50">{{ savingProduct ? m.mobile_saving() : m.mobile_save_product() }}</button>
    </div>

    <p v-if="store.loading && !store.products.length" class="text-sm text-slate-500 text-center py-6">{{ m.mobile_inventory_chargement_de_l_inventaire_xwjcl() }}</p>
    <p v-if="store.error" class="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">{{ store.error }}</p>

    <!-- Product Cards -->
    <ul class="space-y-2.5 list-none p-0 m-0">
      <li
        v-for="p in filtered"
        :key="p.sku"
        class="bg-white rounded-2xl border p-3.5 shadow-xs space-y-2.5"
        :class="p.noSku ? 'border-rose-300 ring-1 ring-rose-100' : 'border-slate-200'"
      >
        <!-- Urgent NO SKU Strip -->
        <div v-if="p.noSku" class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
          <span>{{ m.mobile_inventory_sans_sku_urgent_corriger_le_1vzk8() }}</span>
          <button type="button" @click="startEdit(p)" class="underline text-rose-900 shrink-0">{{ m.mobile_inventory_modifier_le_sku_5na6x() }}</button>
        </div>

        <div class="flex items-start justify-between gap-2">
          <div class="flex items-start gap-3 min-w-0 flex-1">
            <img
              v-if="hasImage(p)"
              :src="p.thumbnail_url"
              :alt="p.name || p.displaySku || p.sku"
              loading="lazy"
              decoding="async"
              width="56"
              height="56"
              class="w-14 h-14 rounded-xl object-cover bg-slate-100 border border-slate-200 shrink-0"
              @error="onImgError(p)"
            />
            <div
              v-else
              class="w-14 h-14 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 text-base font-bold flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              {{ productInitial(p) }}
            </div>

            <div class="min-w-0">
              <div class="flex items-center flex-wrap gap-1.5">
                <span class="font-mono text-xs font-bold px-2 py-0.5 rounded-md"
                      :class="p.noSku ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-800'">
                  {{ p.displaySku || p.sku }}
                </span>
                <span v-if="p.isReturn" class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
                  {{ p.returnLabel || m.mobile_return_label() }}
                </span>
                <span v-if="p.pinnedPrice" class="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[11px] font-semibold">
                  {{ m.mobile_inventory_prix_fixe_a5szj() }}
                </span>
                <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                      :class="p.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'">
                  {{ p.active ? m.mobile_inventory_status_active() : m.mobile_inventory_status_draft() }}
                </span>
              </div>
              <p class="text-sm font-semibold text-slate-900 mt-1 leading-snug">{{ p.name }}</p>
              <p class="text-xs text-slate-500 mt-0.5">
                <span v-if="p.brand">{{ p.brand }}</span>
                <span v-if="p.brand && p.category"> · </span>
                <span v-if="p.category">{{ p.category }}</span>
              </p>
            </div>
          </div>

          <div class="text-right shrink-0">
            <div v-if="p.priced" class="text-sm font-bold text-slate-900">{{ p.effectivePrice }} DH</div>
            <div v-else class="text-[11px] font-bold px-2 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
              {{ m.product_no_price_available() }}
            </div>
            <div
              v-if="Number(p.market_price) > 0"
              class="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-teal-50 text-teal-700 border border-teal-200"
              :title="m.mobile_market_price_help()"
            >
              <span>{{ m.mobile_market_price() }}: {{ p.market_price }} DH</span>
              <a
                v-if="p.market_price_url"
                :href="p.market_price_url"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center text-teal-700 hover:text-teal-900"
                :aria-label="m.mobile_view_source()"
                :title="m.mobile_view_source()"
                @click.stop
              >
                <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </a>
            </div>
            <div class="text-xs text-slate-500 mt-1">
              {{ m.mobile_inventory_stock_19zhq() }} <strong class="text-slate-900">{{ p.stock }}</strong>
              <span v-if="p.isReturn && p.sealedQty !== p.stock" class="block text-[10px] text-amber-700">
                {{ p.sealedQty }} {{ m.mobile_inventory_scelle_1b949() }} {{ p.returnQty }} retour
              </span>
            </div>
          </div>
        </div>

        <!-- Touch-Friendly Action Row -->
        <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div class="flex items-center gap-1.5">
            <button type="button" @click="quickAdjust(p, -1)" :disabled="isSkuBusy(p.sku)" class="w-10 h-10 rounded-xl bg-slate-100 text-slate-800 font-bold text-base disabled:opacity-50 active:scale-95">-1</button>
            <button type="button" @click="quickAdjust(p, 1)" :disabled="isSkuBusy(p.sku)" class="w-10 h-10 rounded-xl bg-slate-100 text-slate-800 font-bold text-base disabled:opacity-50 active:scale-95">+1</button>
          </div>
          <div class="flex items-center gap-1.5 flex-1 justify-end">
            <input
              v-model="pinDraft[p.sku]"
              type="text"
              inputmode="decimal"
              maxlength="16"
              :placeholder="m.mobile_inventory_prix_dh_1dnar()"
              :aria-label="m.mobile_inventory_prix_fixe_a5szj()"
              class="w-24 h-10 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs"
            />
            <button type="button" @click="setPin(p)" :disabled="isPinBusy(p.sku)" class="h-10 px-3 rounded-xl bg-blue-700 text-white text-xs font-semibold disabled:opacity-50 active:scale-95">
              {{ m.mobile_inventory_fixer_14yi2() }}
            </button>
            <button type="button" @click="startEdit(p)" class="h-10 px-3 rounded-xl bg-slate-900 text-white text-xs font-semibold active:scale-95">
              {{ m.admin_edit() }}
            </button>
          </div>
        </div>
      </li>
    </ul>

    <p v-if="!store.loading && !filtered.length" class="empty-state">{{ m.mobile_empty_inventory() }}</p>

    <!-- Bottom Sheet Edit Modal -->
    <div v-if="editing" class="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end" @click.self="editing = null">
      <div class="w-full max-w-xl mx-auto bg-white rounded-t-3xl p-5 pb-8 shadow-2xl space-y-3 max-h-[85vh] overflow-y-auto">
        <div class="flex items-center justify-between">
          <div>
            <h3 class="text-base font-bold text-slate-900">{{ m.admin_edit() }} {{ editing.displaySku || editing.sku }}</h3>
            <p v-if="editing.noSku" class="text-xs font-semibold text-rose-700">{{ m.mobile_inventory_sans_sku_saisissez_le_vrai_1uhui() }}</p>
          </div>
          <button type="button" @click="editing = null" class="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold">{{ m.mobile_close() }}</button>
        </div>

        <label class="block text-xs font-semibold text-slate-600">
          {{ m.mobile_inventory_sku_code_modele_16l0b() }}
          <input v-model="editForm.sku" maxlength="64" class="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm font-mono" />
        </label>
        <label class="block text-xs font-semibold text-slate-600">
          {{ m.mobile_inventory_nom_du_produit_1ra50() }}
          <input v-model="editForm.name" maxlength="160" class="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
        </label>
        <div class="grid grid-cols-2 gap-2">
          <label class="block text-xs font-semibold text-slate-600">
            {{ m.mobile_inventory_prix_de_vente_de_base_wtngs() }}
            <input v-model="editForm.salePrice" type="text" inputmode="decimal" maxlength="16" class="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
          </label>
          <label class="block text-xs font-semibold text-slate-600">
            {{ m.mobile_inventory_qte_en_stock_iinqz() }}
            <input v-model="editForm.stock" type="number" inputmode="numeric" min="0" step="1" maxlength="9" class="mt-1 w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm" />
          </label>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <select v-model="editForm.category" class="min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm">
            <option value="">{{ m.mobile_inventory_categorie_1eki8() }}</option>
            <option v-for="c in store.categories" :key="c.id" :value="c.name">{{ c.name }}</option>
          </select>
          <select v-model="editForm.brand" class="min-h-[44px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm">
            <option value="">{{ m.mobile_inventory_marque_3e838() }}</option>
            <option v-for="b in store.brands" :key="b.id" :value="b.name">{{ b.name }}</option>
          </select>
        </div>
        <label class="flex items-center gap-2 text-xs font-medium text-slate-700">
          <input type="checkbox" v-model="editForm.active" class="w-4 h-4" /> {{ m.admin_promotions_actif() }}
        </label>

        <div class="flex items-center gap-2 pt-2">
          <button type="button" @click="saveEdit" :disabled="savingEdit" class="flex-1 min-h-[44px] rounded-xl bg-blue-700 text-white font-semibold text-sm disabled:opacity-50">{{ savingEdit ? m.mobile_saving() : m.mobile_save_changes() }}</button>
          <button v-if="editing.pinnedPrice" type="button" @click="clearPinAndClose(editing)" :disabled="isPinBusy(editing.sku)" class="px-3 min-h-[44px] rounded-xl bg-amber-100 text-amber-900 font-semibold text-xs disabled:opacity-50">{{ m.mobile_inventory_retirer_le_prix_fixe_edy7q() }}</button>
          <button type="button" @click="confirmArchiveSku = editing.sku" :disabled="savingEdit" class="px-3 min-h-[44px] rounded-xl bg-rose-50 text-rose-700 font-semibold text-xs border border-rose-200 disabled:opacity-50">{{ m.web_admin_archiver_1i8ga() }}</button>
        </div>

        <div v-if="confirmArchiveSku === editing.sku" class="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-2">
          <span class="text-xs font-semibold text-rose-900">{{ m.web_admin_archiver_1i8ga() }} {{ editing.sku }} ?</span>
          <div class="flex gap-2">
            <button type="button" @click="confirmArchiveSku = ''" class="px-2.5 py-1 rounded-lg bg-white text-xs">{{ m.admin_annuler() }}</button>
            <button type="button" @click="remove(editing.sku)" class="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold">{{ m.mobile_confirm() }}</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useInventoryStore } from '../stores/inventory'
import { parseSafeStock, parseSafeMoney, validateSku, validateProductName } from '../lib/validation'
import { m, friendlyMessage } from '../lib/messages.js'

const route = useRoute()
const store = useInventoryStore()
const q = ref('')
const activeFilter = ref(route.query.filter === 'nosku' ? 'nosku' : 'all')
const showAdd = ref(false)
const msg = ref('')
const msgError = ref(false)
const savingProduct = ref(false)
const savingEdit = ref(false)
const busySkus = ref(new Set())
const pinBusySku = ref('')
const editing = ref(null)
const confirmArchiveSku = ref('')
const pinDraft = ref({})
const brokenImages = ref(new Set())

function showMessage(text, isError = false) {
  msg.value = text
  msgError.value = isError
}

function isSkuBusy(sku) {
  return busySkus.value.has(sku)
}

function isPinBusy(sku) {
  return pinBusySku.value === sku
}

async function withSkuLock(sku, task) {
  if (isSkuBusy(sku)) return
  const next = new Set(busySkus.value)
  next.add(sku)
  busySkus.value = next
  try {
    await task()
  } finally {
    const done = new Set(busySkus.value)
    done.delete(sku)
    busySkus.value = done
  }
}

function imgKey(p) {
  return String(p?.sku || p?.displaySku || p?.name || '')
}

function onImgError(p) {
  const key = imgKey(p)
  if (!key) return
  const next = new Set(brokenImages.value)
  next.add(key)
  brokenImages.value = next
}

function hasImage(p) {
  return !!(p?.thumbnail_url && !brokenImages.value.has(imgKey(p)))
}

function productInitial(p) {
  return ((p?.brand || p?.name || '?').trim()[0] || '?').toUpperCase()
}

const form = ref({
  sku: '', name: '', description: '', purchasePrice: '', salePrice: '',
  vatRate: '20', stock: '0', category: '', brand: '', active: true,
})
const editForm = ref({})

watch(() => route.query.filter, (val) => {
  if (val === 'nosku') activeFilter.value = 'nosku'
})

const totalUnits = computed(() => store.products.reduce((acc, p) => acc + (Number(p.stock) || 0), 0))
const noSkuList = computed(() => store.products.filter(p => p.noSku))
const unpricedList = computed(() => store.products.filter(p => !p.priced))
const returnList = computed(() => store.products.filter(p => p.isReturn))

const filterTabs = computed(() => [
  { id: 'all', label: 'Tous', count: store.products.length },
  { id: 'nosku', label: 'NO SKU', count: noSkuList.value.length },
  { id: 'noprice', label: 'Sans prix', count: unpricedList.value.length },
  { id: 'returns', label: 'Retours', count: returnList.value.length },
])

const filtered = computed(() => {
  const term = q.value.toLowerCase().trim()
  return store.products.filter(p => {
    if (activeFilter.value === 'nosku' && !p.noSku) return false
    if (activeFilter.value === 'noprice' && p.priced) return false
    if (activeFilter.value === 'returns' && !p.isReturn) return false
    if (!term) return true
    return `${p.sku} ${p.displaySku || ''} ${p.name} ${p.category || ''} ${p.brand || ''}`.toLowerCase().includes(term)
  })
})

onMounted(load)

async function load() {
  await Promise.all([
    store.fetchProducts(),
    store.fetchCategories(),
    store.fetchBrands(),
  ])
}

async function doClearPin(p) {
  await store.setPinnedPrice({ sku: p.sku, pinnedPrice: '' })
  showMessage(`Pin cleared for ${p.displaySku || p.sku}.`)
}

async function setPin(p) {
  if (isPinBusy(p.sku)) return
  pinBusySku.value = p.sku
  showMessage('')
  try {
    const raw = pinDraft.value[p.sku]
    if (raw === undefined || String(raw).trim() === '' || Number(raw) === 0) {
      await doClearPin(p)
      return
    }
    const pinnedPrice = parseSafeMoney(raw, { field: m.mobile_field_pinned_price(), required: true })
    await store.setPinnedPrice({ sku: p.sku, pinnedPrice })
    pinDraft.value[p.sku] = ''
    showMessage(`Pinned price saved for ${p.displaySku || p.sku}.`)
  } catch (e) {
    showMessage(friendlyMessage(e), true)
  } finally {
    pinBusySku.value = ''
  }
}

async function clearPin(p) {
  if (isPinBusy(p.sku)) return
  pinBusySku.value = p.sku
  showMessage('')
  try {
    await doClearPin(p)
  } catch (e) {
    showMessage(friendlyMessage(e), true)
  } finally {
    pinBusySku.value = ''
  }
}

async function clearPinAndClose(p) {
  await clearPin(p)
  if (!msgError.value) editing.value = null
}

async function addProduct() {
  if (savingProduct.value) return
  savingProduct.value = true
  showMessage('')
  try {
    const sku = validateSku(form.value.sku)
    if (!sku.ok) throw new Error(sku.message)
    const name = validateProductName(form.value.name)
    if (!name.ok) throw new Error(name.message)

    await store.createProduct({
      sku: sku.value,
      name: name.value,
      description: form.value.description,
      purchasePrice: parseSafeMoney(form.value.purchasePrice, { field: m.mobile_field_purchase_price() }),
      salePrice: parseSafeMoney(form.value.salePrice, { field: m.mobile_field_sale_price() }),
      vatRate: parseSafeMoney(form.value.vatRate, { field: m.mobile_field_vat_rate(), fallback: '20', max: 100 }),
      stock: parseSafeStock(form.value.stock, { field: m.mobile_field_stock() }),
      active: form.value.active,
      category: form.value.category,
      brand: form.value.brand,
    })
    showMessage('Produit créé !')
    form.value = { sku: '', name: '', description: '', purchasePrice: '', salePrice: '', vatRate: '20', stock: '0', category: '', brand: '', active: true }
    showAdd.value = false
  } catch (e) {
    showMessage(friendlyMessage(e), true)
  } finally {
    savingProduct.value = false
  }
}

function startEdit(p) {
  confirmArchiveSku.value = ''
  editing.value = p
  editForm.value = {
    sku: p.noSku ? '' : p.sku,
    name: p.name, description: p.description || '',
    purchasePrice: p.purchasePrice, salePrice: p.salePrice,
    vatRate: p.vatRate, stock: p.stock,
    category: p.category || '', brand: p.brand || '', active: p.active,
  }
}

async function saveEdit() {
  if (savingEdit.value || !editing.value) return
  savingEdit.value = true
  showMessage('')
  try {
    const sku = validateSku(editForm.value.sku)
    if (!sku.ok) throw new Error(sku.message)
    const name = validateProductName(editForm.value.name)
    if (!name.ok) throw new Error(name.message)
    const originalSku = editing.value.sku

    await store.updateProduct(originalSku, {
      sku: sku.value,
      name: name.value,
      description: editForm.value.description,
      purchasePrice: parseSafeMoney(editForm.value.purchasePrice, { field: m.mobile_field_purchase_price() }),
      salePrice: parseSafeMoney(editForm.value.salePrice, { field: m.mobile_field_sale_price() }),
      vatRate: parseSafeMoney(editForm.value.vatRate, { field: m.mobile_field_vat_rate(), fallback: '20', max: 100 }),
      stock: parseSafeStock(editForm.value.stock, { field: m.mobile_field_stock() }),
      active: editing.value.pinnedPrice ? true : editForm.value.active,
      category: editForm.value.category,
      brand: editForm.value.brand,
      baseCatalogVersion: store.catalogVersion || undefined,
    })
    showMessage(`Saved ${sku.value}.`)
    editing.value = null
  } catch (e) {
    showMessage(friendlyMessage(e), true)
  } finally {
    savingEdit.value = false
  }
}

async function remove(sku) {
  await withSkuLock(sku, async () => {
    showMessage('')
    try {
      await store.deleteProduct(sku, store.catalogVersion)
      confirmArchiveSku.value = ''
      editing.value = null
      showMessage(`Archived ${sku}.`)
    } catch (e) {
      showMessage(friendlyMessage(e), true)
    }
  })
}

async function quickAdjust(p, delta) {
  await withSkuLock(p.sku, async () => {
    showMessage('')
    try {
      const baseStock = parseSafeStock(p.stock, { field: m.mobile_field_stock() })
      parseSafeStock(baseStock + delta, { field: m.mobile_field_stock() })
      await store.adjustStock(p.sku, delta, baseStock)
      showMessage(`${p.displaySku || p.sku}: stock adjusted by ${delta > 0 ? '+' : ''}${delta}.`)
    } catch (e) {
      showMessage(e.conflict ? m.mobile_conflict() : friendlyMessage(e), true)
      if (e.conflict) await store.fetchProducts().catch(() => {})
    }
  })
}
</script>
