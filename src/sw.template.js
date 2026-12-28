const CACHE = 'mes-films-__VERSION__'
const FILES = __FILES__

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith('mes-films-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  // La page vient du réseau quand il répond, pour recevoir les mises à jour ; le reste vient du cache.
  event.respondWith(
    request.mode === 'navigate'
      ? fetch(request).catch(() => caches.match('/'))
      : caches.match(request).then((hit) => hit ?? fetch(request)),
  )
})
