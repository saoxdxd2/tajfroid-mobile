<template>
  <div class="locale-picker" role="group" :aria-label="m.locale_switch_label()">
    <button
      v-for="lang in locales"
      :key="lang"
      type="button"
      :class="{ active: locale === lang }"
      :aria-pressed="locale === lang"
      @click="setAppLocale(lang)"
    >{{ lang.toUpperCase() }}</button>
  </div>
</template>

<script setup>
import { m } from '../lib/messages'
import { locale, locales, setAppLocale } from '../lib/locale'
</script>

<style scoped>
.locale-picker {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.16);
}
.locale-picker button {
  min-width: 30px;
  min-height: 26px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: #64748b;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.04em;
  cursor: pointer;
}
.locale-picker button.active {
  background: #fff;
  color: #1d4ed8;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.14);
}
</style>
