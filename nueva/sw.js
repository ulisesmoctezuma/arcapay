importScripts('./config.js');
/* ARCAPAY — service worker: abre al instante, manda lo capturado sin señal, muestra los avisos y recibe archivos de "Compartir". */
// La versión está en varios archivos y tiene que ser la misma: se cambia con «node herramientas/version.mjs 1.30.0».
const VERSION = '1.29.0';
const CACHE = 'cg-shell-v68';
const V = '?v=' + VERSION;
importScripts('./app/envios.js' + V);
const PARTES = ['estilos.css', 'envios.js', 'nucleo.js', 'pagar.js', 'captura.js', 'detalle.js', 'encargos.js', 'solicitudes.js', 'porenviar.js', 'mas.js', 'avisos.js', 'cobrar.js', 'porpagar.js', 'reportes.js', 'seguros.js', 'admin.js'];
const SHELL = ['./index.html', './config.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './icon-avisos-192.png', './icon-aviso-96.png', './montserrat-latin.woff2'].concat(PARTES.map((p) => './app/' + p + V));
const RAIZ = new URL('./', self.location).pathname;

self.addEventListener('install', (e) => {
  // "reload": toma los archivos recién subidos, no una copia vieja del navegador.
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })));
    // La pantalla y sus partes tienen que ser de la misma versión; si GitHub todavía da la anterior, se intenta después.
    const idx = await (await c.match('./index.html')).text();
    if (!idx.includes('nucleo.js' + V)) { await caches.delete(CACHE); throw new Error('index.html todavía no es de la versión ' + VERSION); }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const ks = (await caches.keys()).filter((k) => /^cg-shell-v/.test(k) && k !== CACHE);
    // Se conserva la versión anterior para las pantallas que siguen abiertas con ella; las más viejas se borran.
    const n = (k) => +k.slice(10) || 0, previa = ks.slice().sort((a, b) => n(b) - n(a))[0];
    await Promise.all(ks.filter((k) => k !== previa).map((k) => caches.delete(k)));
    await self.clients.claim();
    if (previa) (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).forEach((cl) => cl.postMessage({ tipo: 'arcapay-nueva', version: VERSION }));
  })());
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
  // Las partes de app/ llevan su versión en la dirección: si está guardada, esa es.
  if (/[?&]v=/.test(url.search)) { e.respondWith(caches.open(CACHE).then((c) => c.match(req)).then((hit) => hit || caches.match(req)).then((hit) => hit || fetch(req))); return; }
  e.respondWith(caches.open(CACHE).then((c) => c.match(req)).then((hit) => {
    const red = fetch(req).then((r) => { if (r.ok) { const copia = r.clone(); caches.open(CACHE).then((c) => c.put(req, copia)); } return r; }).catch(() => hit || Response.error());
    return hit || red;
  }));
});
// La pantalla sale de inmediato de lo guardado en el teléfono. La versión nueva llega completa con el sw.js nuevo
// (nunca una parte sí y otra no) y la app avisa «Hay una versión nueva» para tomarla con un toque.
async function abrirApp(e) {
  const c = await caches.open(CACHE), guardada = await c.match('./index.html');
  if (!guardada) return fetch(e.request).catch(() => caches.match('./index.html').then((x) => x || Response.error()));
  e.waitUntil(self.registration.update().catch(() => {}));
  return guardada;
}

// Volvió la señal: Android despierta esto aunque ARCAPAY esté cerrada.
self.addEventListener('sync', (e) => {
  if (e.tag !== 'arcapay-envios') return;
  e.waitUntil(self.ENVIOS.enviar().then((r) => { if (r === 'red') throw new Error('sin señal'); }));
});

// Avisos: el servidor manda { titulo, texto, ruta, tag }.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = {}; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'ARCAPAY', {
    body: d.texto || 'Tienes pendientes por revisar.', icon: './icon-192.png', badge: './icon-aviso-96.png', lang: 'es-MX',
    tag: d.tag || 'arcapay', renotify: true, data: { ruta: /^#\//.test(d.ruta || '') ? d.ruta : '#/inicio' }
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const ruta = (e.notification.data && e.notification.data.ruta) || '#/inicio';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const cl = cs.find((x) => new URL(x.url).pathname.startsWith(RAIZ));
    if (!cl) return self.clients.openWindow('./' + ruta);
    cl.postMessage({ tipo: 'arcapay-ir', ruta });
    return cl.focus();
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
