// Jeu hors ligne : la page vient du réseau quand il y en a, sinon de la dernière visite.
// Les fichiers d'assets/ portent leur empreinte dans leur nom : une fois en cache, ils ne changent plus.
const CACHE = 'grainier-3-3-1';
const SHELL = ['/', '/manifest.webmanifest', '/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(SHELL);
    // On lit la page pour trouver ses fichiers, et on les garde dès la première visite.
    const html = await (await cache.match('/')).text();
    const files = [...new Set(html.match(/\/assets\/[^"']+/g) ?? [])];
    await cache.addAll(files);
    // Les polices ne sont citées que dans la feuille de style.
    for (const f of files.filter((x) => x.endsWith('.css'))) {
      const css = await (await cache.match(f)).text();
      await cache.addAll([...new Set(css.match(/\/assets\/[^"')]+/g) ?? [])]);
    }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const res = await fetch(e.request);
        if (res.ok) await cache.put('/', res.clone());
        return res;
      } catch { return (await cache.match('/')) ?? Response.error(); }
    })());
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), hit = await cache.match(e.request, { ignoreVary: true });
    if (hit) return hit;
    const res = await fetch(e.request);
    if (res.ok) {
      await cache.put(e.request, res.clone());
      // Une nouvelle version arrive avec de nouveaux noms : on jette les anciens fichiers du même genre.
      if (/^\/assets\/.+\.(js|css)$/.test(url.pathname)) {
        const ext = url.pathname.split('.').pop(), page = await (await cache.match('/'))?.text() ?? '';
        for (const k of await cache.keys()) { const p = new URL(k.url).pathname; if (p.startsWith('/assets/') && p.endsWith('.' + ext) && p !== url.pathname && !page.includes(p)) await cache.delete(k); }
      }
    }
    return res;
  })());
});
