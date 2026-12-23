importScripts('./config.js');
/* ARCAPAY — service worker: abre al instante, funciona como app y recibe archivos de "Compartir". */
const CACHE = 'cg-shell-v64';
const SHELL = ['./index.html', './config.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './icon-avisos-192.png', './montserrat-latin.woff2'];
const RAIZ = new URL('./', self.location).pathname;

self.addEventListener('install', (e) => {
  // "reload": toma los archivos recién subidos, no una copia vieja del navegador.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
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
  // La API (script.google.com) y lo de otros sitios van directo a la red; nunca se guardan datos en caché.
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    if (url.pathname === RAIZ || url.pathname === RAIZ + 'index.html') { e.respondWith(abrirApp(e)); return; }
    e.respondWith(fetch(req).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => {
    const red = fetch(req).then((r) => { if (r.ok) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(req, copia)); } return r; }).catch(() => hit);
    return hit || red;
  }));
});
// La pantalla sale de inmediato de lo guardado en el teléfono; la versión nueva se baja por detrás
// y la app avisa «Hay una versión nueva» para tomarla con un toque.
async function abrirApp(e) {
  const c = await caches.open(CACHE);
  const guardada = await c.match('./index.html');
  if (!guardada) {
    return fetch(e.request).then((r) => { if (r.ok && !r.redirected) c.put('./index.html', r.clone()); return r; })
      .catch(() => caches.match('./index.html').then((x) => x || Response.error()));
  }
  e.waitUntil(ponerAlDia(c, guardada.clone()));
  return guardada;
}
async function ponerAlDia(c, anterior) {
  try {
    const r = await fetch('./index.html', { cache: 'no-cache' });
    if (!r.ok || r.redirected) return;
    const [nueva, vieja] = await Promise.all([r.clone().text(), anterior.text()]);
    if (nueva === vieja) return;
    await c.put('./index.html', r);
    const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    cs.forEach((cl) => cl.postMessage({ tipo: 'arcapay-nueva' }));
  } catch (err) { /* sin red: se queda la guardada */ }
}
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
