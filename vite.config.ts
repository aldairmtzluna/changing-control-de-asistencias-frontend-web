import fs from 'node:fs'
import path from 'node:path'

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/**
 * Lee una variable de un archivo .env sin expandir `$`.
 *
 * Vite (y dotenv, que usa por dentro) pueden interpretar `$VAR` dentro de los
 * valores. La API key se lee a mano para conservarla exacta y sólo se usa en
 * el proxy del servidor de desarrollo; nunca se define en el bundle.
 */
function readEnvRaw(file: string, key: string): string {
  try {
    const full = path.resolve(process.cwd(), file)
    if (!fs.existsSync(full)) return ''
    const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/)
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eq = trimmed.indexOf('=')
      if (eq === -1) continue
      if (trimmed.slice(0, eq).trim() !== key) continue
      let value = trimmed.slice(eq + 1).trim()
      // Quita comillas envolventes, sin tocar el contenido.
      if (
        (value.startsWith("'") && value.endsWith("'")) ||
        (value.startsWith('"') && value.endsWith('"'))
      ) {
        value = value.slice(1, -1)
      }
      return value
    }
  } catch {
    // Sin archivo o sin permisos: se devuelve vacío y la app lo reporta.
  }
  return ''
}

export default defineConfig(() => {
  // Vacío significa mismo origen: Vite reenvía /api al backend local.
  // Así funciona en localhost, desde otro dispositivo o desde un túnel.
  const apiUrl = readEnvRaw('.env', 'VITE_API_URL')
  const apiKey = readEnvRaw('.env', 'API_KEY')
  const apiUserAgent = readEnvRaw('.env', 'API_USER_AGENT')

  // Estas cabeceras se agregan del lado del servidor de desarrollo. Nunca
  // llegan al navegador ni al bundle.
  const proxyHeaders = apiKey
    ? { 'x-api-key': apiKey, 'x-user-agent': apiUserAgent }
    : undefined

  const proxy = {
    '/api': {
      target: 'http://127.0.0.1:4000',
      changeOrigin: true,
      headers: proxyHeaders,
    },
    '/health': {
      target: 'http://127.0.0.1:4000',
      changeOrigin: true,
    },
  };

  return {
    plugins: [react()],
    define: {
      __API_URL__: JSON.stringify(apiUrl),
    },
    server: {
      host: true,
      port: 5173,
      strictPort: true,
      proxy,
    },
    preview: {
      host: true,
      port: 4173,
      proxy,
    },
  }
})
