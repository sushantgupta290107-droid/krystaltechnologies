/* Krystal Technologies.
   Earlier versions of this site installed an offline cache. This worker removes it:
   it deletes every cache, unregisters itself and reloads open tabs, so visitors always
   get the current site from the network. */
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
    await self.registration.unregister();
    const tabs = await self.clients.matchAll({ type: 'window' });
    tabs.forEach((tab) => tab.navigate(tab.url));
  })());
});
