import { ref, watch } from 'vue'
import { getLocale, getTextDirection, locales, setLocale as paraglideSetLocale } from '../../paraglide/runtime'

const STORAGE_KEY = 'tajfroid_locale'

function normalize(value) {
  const lang = String(value || '').toLowerCase().split('-')[0]
  return locales.includes(lang) ? lang : 'fr'
}

const stored = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null
export const locale = ref(normalize(stored || getLocale()))

export function applyDocumentLocale(lang = locale.value) {
  if (typeof document === 'undefined') return
  document.documentElement.lang = lang
  // Arabic is right-to-left; keep the mapping explicit so the offline shell and
  // Paraglide runtime agree before hydration.
  document.documentElement.dir = lang === 'ar' ? 'rtl' : getTextDirection(lang)
}

export function setAppLocale(next) {
  const lang = normalize(next)
  locale.value = lang
  applyDocumentLocale(lang)
  if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, lang)
  // Paraglide also persists via its own localStorage/cookie strategies.
  paraglideSetLocale(lang, { reload: false })
  return lang
}

watch(locale, (lang) => applyDocumentLocale(lang), { immediate: true })

export { locales }
