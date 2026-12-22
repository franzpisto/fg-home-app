import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// Inserisce nel service worker l'elenco dei file da precaricare (nomi con hash) e una versione di cache
function swManifest() {
  const walk = (dir, base = '') => readdirSync(dir).flatMap((f) => {
    const p = join(dir, f), rel = `${base}/${f}`;
    return statSync(p).isDirectory() ? walk(p, rel) : [rel];
  });
  return {
    name: 'sw-manifest',
    apply: 'build',
    closeBundle() {
      const dist = new URL('./dist', import.meta.url).pathname;
      const files = walk(dist).filter((f) => !/^\/(sw\.js|mock\/|icons\/icon\.svg)/.test(f) && !f.endsWith('.map'));
      const list = ['/', ...files.filter((f) => f !== '/index.html')];
      const ver = createHash('sha1').update(files.map((f) => f + statSync(join(dist, f)).size).join()).digest('hex').slice(0, 8);
      const sw = readFileSync(join(dist, 'sw.js'), 'utf8').replace(/\/\*PRECACHE\*\/.*?\/\*END\*\//, JSON.stringify(list)).replace('__VERSION__', `${pkg.version}-${ver}`);
      writeFileSync(join(dist, 'sw.js'), sw);
    },
  };
}

export default defineConfig({
  plugins: [svelte(), swManifest()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  server: { fs: { allow: ['..'] }, proxy: { '/api': 'http://127.0.0.1:8090' } },
  build: { target: 'es2022', assetsInlineLimit: 0 },
});
