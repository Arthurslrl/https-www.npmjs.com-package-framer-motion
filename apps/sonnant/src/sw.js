/* Service worker : l'app s'ouvre sans réseau. Les noms de fichiers portent leur empreinte, le cache ne vieillit donc jamais. */
const CACHE = 'sonnant-__VERSION__';
const FICHIERS = ['__FICHIERS__'];
// Un hébergeur qui envoie « Vary: Origin » rendrait sinon les fichiers en cache introuvables.
const TROUVER = { ignoreVary: true };

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FICHIERS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((noms) => Promise.all(noms.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  if (e.request.mode === 'navigate') {
    // La page d'abord depuis le réseau, pour recevoir les mises à jour ; depuis le cache si l'on est hors connexion.
    e.respondWith(fetch(e.request).catch(() => caches.match('/', TROUVER)));
    return;
  }
  e.respondWith(caches.match(e.request, TROUVER).then((r) => r ?? fetch(e.request)));
});
