/* Busy Brains service worker: lets the site open without internet. No ads, no third-party code. */
const SHELL = "bb-shell-v1";
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(["/", "/wisdom.json"]).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== SHELL && k !== "bb-libs").map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  const lib = url.hostname === "cdn.jsdelivr.net" || url.hostname === "unpkg.com";
  if (!same && !lib) return;
  if (same && (url.pathname.startsWith("/ges-files/") || url.pathname.startsWith("/admin") || url.pathname === "/sw.js")) return;
  e.respondWith((async () => {
    const cache = await caches.open(SHELL);
    if (lib) {                               /* library: cache first, refresh quietly */
      const hit = await cache.match(req);
      const net = fetch(req).then((r) => { if (r && (r.ok || r.type === "opaque")) cache.put(req, r.clone()); return r; }).catch(() => null);
      return hit || (await net) || Response.error();
    }
    try {                                    /* own files: network first, cache when offline */
      const r = await fetch(req);
      if (r.ok) cache.put(req.mode === "navigate" ? "/" : req, r.clone());
      return r;
    } catch (err) {
      return (await cache.match(req.mode === "navigate" ? "/" : req)) || (await cache.match("/")) || Response.error();
    }
  })());
});
