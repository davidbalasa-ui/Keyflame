import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';

// A new id for every build. The service worker URL carries it, so each deploy
// installs a fresh worker with a fresh cache and players get the update.
const BUILD_ID = new Date().toISOString().replace(/\D/g, '').slice(0, 14);

const MARKER = /\/\* PRECACHE_LIST \*\/ \[[^\]]*\]/;

// Writes every built file into dist/sw.js, so installing the worker saves the
// whole game for offline play. Old .woff fonts are skipped: every browser that
// runs service workers uses the .woff2 copies.
function precacheList(): Plugin {
  let outDir = 'dist';
  return {
    name: 'keyflame-precache',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    closeBundle() {
      const files: string[] = [];
      const walk = (dir: string): void => {
        for (const entry of readdirSync(dir, { withFileTypes: true })) {
          const path = join(dir, entry.name);
          if (entry.isDirectory()) walk(path);
          else files.push(relative(outDir, path).split('\\').join('/'));
        }
      };
      walk(outDir);
      // The tour at /tour/ is a web page for grown-ups, not part of the offline game,
      // and robots.txt and sitemap.xml are only for search engines.
      const urls = ['./', ...files.filter((f) => f !== 'sw.js' && !f.endsWith('.woff') && !f.startsWith('tour/') && f !== 'robots.txt' && f !== 'sitemap.xml').sort().map((f) => `./${f}`)];
      // keyflame.org/math/ and /spelling/ open offline too: cache them by their folder address.
      for (const f of files) if (/^(math|spelling)\/index\.html$/.test(f)) urls.push(`./${f.replace('index.html', '')}`);
      const swPath = join(outDir, 'sw.js');
      const sw = readFileSync(swPath, 'utf8');
      if (!MARKER.test(sw)) throw new Error('sw.js is missing its PRECACHE_LIST marker');
      writeFileSync(swPath, sw.replace(MARKER, JSON.stringify(urls)));
    },
  };
}

// Relative base so the build works on GitHub Pages, Netlify, or any subfolder.
export default defineConfig({
  base: './',
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  plugins: [precacheList()],
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        tour: fileURLToPath(new URL('./tour/index.html', import.meta.url)),
        math: fileURLToPath(new URL('./math/index.html', import.meta.url)),
        spelling: fileURLToPath(new URL('./spelling/index.html', import.meta.url)),
      },
    },
  },
  // Some content tests generate thousands of texts; give them room on slow machines.
  test: { testTimeout: 30000 },
});
