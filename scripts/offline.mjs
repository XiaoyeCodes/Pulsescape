import { readdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { join, relative } from 'node:path'
import { gzipSync } from 'node:zlib'
async function walk(dir) {
  const files = []
  for (const item of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, item.name)
    if (item.isDirectory()) files.push(...(await walk(p)))
    else if (item.name !== 'sw.js') files.push(p)
  }
  return files
}
const files = (await walk('dist')).sort(),
  hash = createHash('sha256')
for (const file of files) {
  hash.update(relative('dist', file))
  hash.update(await readFile(file))
}
const version = hash.digest('hex').slice(0, 12),
  assets = files.map(
    (file) => './' + relative('dist', file).replaceAll('\\', '/'),
  )
await writeFile(
  'dist/sw.js',
  `const prefix='pulsescape:'+new URL(self.registration.scope).pathname+':';
const cacheName=prefix+'${version}';const assets=${JSON.stringify(assets)};
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(c=>c.addAll(assets)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(prefix)&&key!==cacheName).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const r=event.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
event.respondWith(caches.open(cacheName).then(async cache=>{const hit=await cache.match(r);if(hit)return hit;
if(r.mode==='navigate'&&r.url.startsWith(self.registration.scope)){const page=new URL(r.url);page.search='';if(page.pathname.endsWith('/'))page.pathname+='index.html';return await cache.match(page.href)||await cache.match('./index.html')||fetch(r)}return fetch(r)}))});`,
)
const html = await readFile('dist/index.html', 'utf8'),
  entry = html.match(/src="([^"]+\.js)"/)[1]
const bytes = gzipSync(await readFile(join('dist', entry))).length
console.log(
  `Offline precache: ${assets.length} files. Entry JS gzip: ${(bytes / 1024).toFixed(1)} KiB.`,
)
if (bytes >= 250 * 1024) throw Error('Entry JS exceeds 250 KiB gzip')
