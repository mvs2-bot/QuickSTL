// QuickSTL – Service Worker (offline-fähig, Aufbau wie ErsteHilfe)
// Bei jeder Änderung an gecachten Dateien die Cache-Version erhöhen, neue Dateien in ASSETS aufnehmen.
// Alle mvs2-Apps teilen sich den Cache-Speicher dieser Adresse: nur eigene alte Versionen (PREFIX) löschen.
const PREFIX = 'quickstl-';
const CACHE = 'quickstl-v4';
const ASSETS = ['./', './index.html', './formate.js', '/shared/ios-nav.js', './manifest.json', './icon.svg',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png'];
// three.js mit fester Version vom CDN (gleiche Adressen wie in index.html, dort mit Prüfsumme)
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.128.0/';
const EXTRA = ['build/three.min.js', 'examples/js/controls/OrbitControls.js', 'examples/js/loaders/STLLoader.js'].map(p => CDN + p);
// STEP-Modul (3 MB, Adresse wie in formate.js): erst beim ersten Gebrauch speichern, übersteht neue App-Versionen
const STEP_CACHE = 'quickstl-step-0.0.23';
const STEP = 'https://cdn.jsdelivr.net/npm/occt-import-js@0.0.23/dist/occt-import-js';
const NET_TIMEOUT = 3000; // so lange auf das Netz warten, danach die gespeicherte Seite zeigen

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(ASSETS).then(() => Promise.allSettled(EXTRA.map(u => c.add(u)))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE && k !== STEP_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (EXTRA.includes(req.url)) { e.respondWith(lib(req, CACHE)); return; }
  if (req.url.startsWith(STEP)) { e.respondWith(lib(req, STEP_CACHE)); return; }
  if (new URL(req.url).origin !== location.origin) return;
  e.respondWith(req.mode === 'navigate' ? page(req) : asset(req));
});

// Seite: Network-first – neue Versionen sind sofort da, offline (oder bei sehr langsamem Netz) aus dem Cache
async function page(req) {
  const cache = await caches.open(CACHE);
  const key = new URL(req.url); key.search = ''; // ?a=…&b=… teilen sich einen Eintrag
  const network = fetch(req).then(async res => {
    if (res.ok) await cache.put(key.href, res.clone());
    return res;
  });
  const cached = (await cache.match(key.href)) || (await cache.match('./'));
  if (!cached) return network;
  return Promise.race([
    network.catch(() => cached),
    new Promise(r => setTimeout(() => r(cached), NET_TIMEOUT))
  ]);
}

// Übrige Dateien: Stale-while-revalidate – sofort aus dem Cache, im Hintergrund aktualisieren
async function asset(req) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(req, { ignoreSearch: true });
  const network = fetch(req)
    .then(res => { if (res && res.ok) cache.put(req, res.clone()); return res; })
    .catch(() => cached);
  return cached || network;
}

// CDN-Bibliotheken: feste Version, deshalb einmal laden und aus dem Cache nehmen
async function lib(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req.url);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req.url, res.clone()).catch(() => {}); // Speicher voll: trotzdem anzeigen
  return res;
}
