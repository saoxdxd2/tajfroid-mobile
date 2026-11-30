<template>
  <div class="space-y-3">
    <div class="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-200/80">
      <button
        type="button"
        @click="tab = 'customers'"
        class="min-h-[40px] rounded-xl text-xs font-bold transition"
        :class="tab === 'customers' ? 'bg-white text-[#122b52] shadow-xs' : 'text-slate-600'"
      >
        {{ m.mobile_contacts_customers_jtmz1() }}
      </button>
      <button
        type="button"
        @click="tab = 'suppliers'"
        class="min-h-[40px] rounded-xl text-xs font-bold transition"
        :class="tab === 'suppliers' ? 'bg-white text-[#122b52] shadow-xs' : 'text-slate-600'"
      >
        {{ m.mobile_contacts_suppliers_xrolw() }}
      </button>
    </div>
    <CustomersView v-show="tab === 'customers'" />
    <SuppliersView v-show="tab === 'suppliers'" />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import CustomersView from './CustomersView.vue'
import SuppliersView from './SuppliersView.vue'
import { m } from '../lib/messages.js'

const tab = ref('customers')
</script>
