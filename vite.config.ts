import { readdirSync } from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const INDEX_PATH = 'data/lyrics-index.json'

/** Which songs have a lyrics file, read from public/lyrics/<lang>/<song-id>.txt */
function readLyricsIndex(root: string) {
  const index: Record<string, string[]> = {}
  for (const lang of ['te', 'en']) {
    try {
      index[lang] = readdirSync(path.join(root, 'public/lyrics', lang))
        .filter((f) => f.endsWith('.txt'))
        .map((f) => f.slice(0, -4))
        .sort()
    } catch {
      index[lang] = []
    }
  }
  return JSON.stringify(index)
}

/**
 * Serves /data/lyrics-index.json in dev (read fresh on every request, so a new
 * lyrics file shows its badge on reload) and writes it into the build.
 */
function lyricsIndex(): Plugin {
  let root = process.cwd()
  return {
    name: 'lyrics-index',
    configResolved(config) {
      root = config.root
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== `/${INDEX_PATH}`) return next()
        res.setHeader('Content-Type', 'application/json')
        res.setHeader('Cache-Control', 'no-store')
        res.end(readLyricsIndex(root))
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: INDEX_PATH, source: readLyricsIndex(root) })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react(), lyricsIndex()],
})
