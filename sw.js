// Draw Near setlist: offline support. Built by build-pages.py.
const CACHE = "dn-a27e90b4c9", RUNTIME = "dn-runtime";
const SHELL = ["./", "poster.jpg", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/favicon.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== RUNTIME).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET") return;
  // The page itself: newest from the network, the saved copy when offline.
  if (r.mode === "navigate") {
    e.respondWith(fetch(r).then(res => { const c = res.clone(); caches.open(CACHE).then(ca => ca.put("./", c)); return res; })
      .catch(() => caches.match("./", { ignoreSearch: true })));
    return;
  }
  // Fonts and the pinned database library: keep a copy once loaded.
  if (/^(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net)$/.test(u.hostname)) {
    e.respondWith(caches.open(RUNTIME).then(ca => ca.match(r).then(hit => hit || fetch(r).then(res => { if (res.ok) ca.put(r, res.clone()); return res; }))));
    return;
  }
  // Our own files: saved copy first, refreshed in the background.
  if (u.origin === location.origin) {
    e.respondWith(caches.open(CACHE).then(ca => ca.match(r, { ignoreSearch: true }).then(hit => {
      const net = fetch(r).then(res => { if (res.ok) ca.put(r, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    })));
  }
  // Everything else (the setlist database, YouTube, Spotify) goes straight to the network.
});
