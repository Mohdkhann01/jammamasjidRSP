import { defineConfig, loadEnv, normalizePath } from 'vite'
import react from '@vitejs/plugin-react'
import { readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const frontend = fileURLToPath(new URL('.', import.meta.url))
const html = resolve(frontend, 'html')
const src = normalizePath(resolve(frontend, 'src'))

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, frontend, 'API_PROXY_TARGET')
  const proxy = { '/api': { target: env.API_PROXY_TARGET || 'http://127.0.0.1:5000' } }
  return {
    root: html,
    envDir: frontend,
    publicDir: resolve(frontend, 'public'),
    plugins: [react()],
    resolve: { alias: { '@': src, '/src': src } },
    appType: 'mpa',
    build: {
      outDir: resolve(frontend, 'dist'),
      emptyOutDir: true,
      rolldownOptions: {
        input: readdirSync(html)
          .filter((x) => x.endsWith('.html'))
          .map((x) => resolve(html, x)),
      },
    },
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      proxy,
      fs: { allow: [frontend] },
    },
    preview: { host: '127.0.0.1', port: 5173, strictPort: true, proxy },
  }
})
