/* FitCare & Nutri : fonctionnement hors ligne.
   La page est toujours reprise en ligne quand il y a du réseau ; augmenter VERSION si une icône, la police ou app.css change. */
const PREFIX = 'fitcare-';
const VERSION = PREFIX + 'v1';
const FILES = ['./', 'app.css', 'inter.woff2', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  // Seuls les anciens caches de FitCare sont effacés : d'autres applications peuvent partager la même adresse github.io
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== VERSION).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function save(key, res) {
  if (res.ok) await (await caches.open(VERSION)).put(key, res.clone());
  return res;
}

async function page(req) {
  const cached = await (await caches.open(VERSION)).match('./');
  const net = fetch(req, { cache: 'no-cache' }).then((r) => save('./', r));
  if (!cached) return net;
  net.catch(() => {});
  const slow = new Promise((ok) => setTimeout(() => ok(cached), 4000));
  return Promise.race([net.then((r) => (r.ok ? r : cached)).catch(() => cached), slow]);
}

async function asset(req) {
  return (await (await caches.open(VERSION)).match(req)) || save(req, await fetch(req));
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // Gemini, cartes, etc. : jamais interceptés ni mis en cache
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(e.request.mode === 'navigate' ? page(e.request) : asset(e.request));
});
