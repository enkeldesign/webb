// Retire the earlier game's cache. Never touch neighbouring apps at this origin.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith('postal-')) await caches.delete(key);
  }
  await self.registration.unregister();
})()));
