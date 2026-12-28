import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Écrit sw.js avec la liste des fichiers du site, pour que l'app s'ouvre sans connexion. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const files = ['/', '/manifest.webmanifest', '/apple-touch-icon.png', ...Object.keys(bundle).filter((f) => f !== 'index.html').map((f) => `/${f}`)]
      const template = readFileSync(new URL('./src/sw.template.js', import.meta.url), 'utf8')
      const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8')
      const version = createHash('sha256').update(files.join() + template + html).digest('hex').slice(0, 10)
      const source = template.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

export default defineConfig({ plugins: [react(), offline()] })
