import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const VIRTUAL_ID = 'virtual:app-updated-at'
const RESOLVED_VIRTUAL_ID = `\0${VIRTUAL_ID}`

function formatVietnamDateTime(ms: number): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(new Date(ms))

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '00'

  return `${get('hour')}:${get('minute')} ${get('day')}/${get('month')}/${get('year')}`
}

function getLatestSourceMtime(dir: string): number {
  let latest = 0
  if (!fs.existsSync(dir)) return latest

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      latest = Math.max(latest, getLatestSourceMtime(fullPath))
      continue
    }
    if (/\.test\.[jt]sx?$/.test(entry.name)) continue
    latest = Math.max(latest, fs.statSync(fullPath).mtimeMs)
  }
  return latest
}

function resolveLastUpdatedMs(rootDir: string): number {
  // On Vercel, cloned files share the deploy timestamp; prefer the commit time when available.
  if (process.env.VERCEL) {
    try {
      const sec = Number(
        execSync('git log -1 --format=%ct', { cwd: rootDir, encoding: 'utf8', timeout: 3000 }).trim(),
      )
      if (Number.isFinite(sec) && sec > 0) return sec * 1000
    } catch {
      // Fallback to source file mtime below.
    }
  }

  let latest = getLatestSourceMtime(path.join(rootDir, 'src'))
  const indexHtml = path.join(rootDir, 'index.html')
  if (fs.existsSync(indexHtml)) {
    latest = Math.max(latest, fs.statSync(indexHtml).mtimeMs)
  }
  return latest > 0 ? latest : Date.now()
}

function appUpdatedAtPlugin(): Plugin {
  let rootDir = process.cwd()

  return {
    name: 'app-updated-at',
    configResolved(config) {
      rootDir = config.root
    },
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_VIRTUAL_ID : null
    },
    load(id) {
      if (id !== RESOLVED_VIRTUAL_ID) return null
      const formatted = formatVietnamDateTime(resolveLastUpdatedMs(rootDir))
      return `export const appUpdatedAt = ${JSON.stringify(formatted)};`
    },
    handleHotUpdate({ file, modules, server }) {
      const normalized = file.replace(/\\/g, '/')
      const isSource = normalized.includes('/src/') && !/\.test\.[jt]sx?$/.test(normalized)
      const isIndex = normalized.endsWith('/index.html')
      if (!isSource && !isIndex) return

      const mod = server.moduleGraph.getModuleById(RESOLVED_VIRTUAL_ID)
      if (!mod) return
      server.moduleGraph.invalidateModule(mod)
      return [...modules, mod]
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), appUpdatedAtPlugin()],
})
