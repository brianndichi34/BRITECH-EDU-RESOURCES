// BRITECH PWA service worker: cache app shell so installed app opens fast/offline.
// Settings themselves live in localStorage + the user's account (user_settings),
// so they survive app updates and are restored at next login.
const CACHE = "britech-shell-v4-system-sweep";
const SHELL = ["/", "/manifest.webmanifest", "/brand/britech-192.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
async function trimCache() {
  const cache = await caches.open(CACHE);
  const keys = await cache.keys();
  // Cap runtime cache so old hashed chunks do not accumulate forever.
  for (const key of keys.slice(0, Math.max(0, keys.length - 80))) await cache.delete(key);
}
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.pathname.startsWith("/api/")) return; // never cache API/settings
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put("/", copy)); return r; }).catch(() => caches.match("/")));
    return;
  }
  const hashedAsset = url.pathname.startsWith("/assets/");
  if (hashedAsset) {
    // Hashed build assets are immutable: cache-first is safe.
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
      if (r.ok && url.origin === location.origin) { const copy = r.clone(); caches.open(CACHE).then(async c => { await c.put(e.request, copy); await trimCache(); }); }
      return r;
    })));
    return;
  }
  // Unhashed files (brand, manifest): stale-while-revalidate so updates
  // appear without waiting for a manual cache-version bump.
  e.respondWith(caches.match(e.request).then(hit => {
    const network = fetch(e.request).then(r => {
      if (r.ok && url.origin === location.origin) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => hit);
    return hit || network;
  }));
});
