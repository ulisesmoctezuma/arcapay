/* ARCAPAY — service worker: abre rápido, funciona como app y recibe archivos de "Compartir". */
const CACHE = 'cg-shell-v49';
const SHELL = ['./', './index.html', './config.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './icon-avisos-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== 'cg-share').map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method === 'POST' && url.origin === location.origin && url.pathname.endsWith('/share')) {
    e.respondWith(recibirCompartido(req));
    return;
  }
  // La API (script.google.com) y las fuentes van directo a la red; nunca se guardan datos en caché.
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const copia = r.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copia)); return r; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => {
    const red = fetch(req).then((r) => { if (r.ok) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(req, copia)); } return r; }).catch(() => hit);
    return hit || red;
  }));
});
async function recibirCompartido(req) {
  const fd = await req.formData();
  const c = await caches.open('cg-share');
  for (const k of await c.keys()) await c.delete(k);
  let i = 0;
  for (const f of fd.getAll('files')) {
    if (!f || typeof f === 'string') continue;
    await c.put(`./__share/${i++}`, new Response(f, { headers: { 'Content-Type': f.type || 'application/octet-stream', 'X-Name': encodeURIComponent(f.name || 'archivo-' + i) } }));
  }
  const texto = ['title', 'text', 'url'].map((k) => fd.get(k)).filter(Boolean).join(' ');
  if (texto) await c.put('./__share/text', new Response(texto));
  return Response.redirect('./?share=1#/gasto/nuevo', 303);
}
