import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { paraglideVitePlugin } from '@inlang/paraglide-js'

const project = path.resolve('../shared/i18n/project.inlang')
const outdir = path.resolve('paraglide')
const inputs = [
  path.join(project, 'settings.json'),
  ...['fr', 'en', 'ar'].map(locale => path.resolve(`../shared/i18n/messages/${locale}.json`)),
]
const generated = path.join(outdir, 'runtime.js')

// Generated output lives outside `src` so the release QA scanner does not read
// Paraglide's documentation examples as real message calls. Regenerate when the
// catalog changes; reuse cached output on ordinary builds to stay fast.
const needsCompile = !inputs.every(file => fs.existsSync(file))
  || !fs.existsSync(generated)
  || inputs.some(file => fs.statSync(file).mtimeMs > fs.statSync(generated).mtimeMs)

const paraglide = paraglideVitePlugin({
  project: '../shared/i18n/project.inlang',
  outdir: './paraglide',
  emitTsDeclarations: false,
  strategy: ['localStorage', 'cookie', 'baseLocale'],
})

export default defineConfig({
  plugins: [
    ...(needsCompile ? [paraglide] : []),
    vue(),
    tailwindcss(),
  ],
  build: {
    outDir: 'dist',
  },
  server: { port: 5173 },
})
