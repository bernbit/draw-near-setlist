// Draw Near setlist: offline support. Built by build-pages.py.
const CACHE = "dn-0de0ab83b8", RUNTIME = "dn-runtime";
const SHELL = ["./", "poster.jpg", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png", "icons/favicon.png", "vendor/soundtouch-processor.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== RUNTIME && k !== AUDIO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const AUDIO = "dn-audio", AUDIO_MAX = 40;
async function audio(r) {
  const ca = await caches.open(AUDIO), key = r.url.split("?")[0];
  const hit = await ca.match(key);
  const range = r.headers.get("range");
  if (hit) {
    if (!range) return hit;
    const buf = await hit.arrayBuffer(), m = /bytes=(\d*)-(\d*)/.exec(range), size = buf.byteLength;
    let a = m && m[1] ? +m[1] : 0, b = m && m[2] ? +m[2] : size - 1;
    if (m && !m[1] && m[2]) { a = Math.max(0, size - +m[2]); b = size - 1; }
    b = Math.min(b, size - 1);
    if (a > b) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    return new Response(buf.slice(a, b + 1), { status: 206, headers: { "Content-Type": hit.headers.get("Content-Type") || "audio/mpeg", "Content-Range": `bytes ${a}-${b}/${size}`, "Content-Length": String(b - a + 1), "Accept-Ranges": "bytes" } });
  }
  const res = await fetch(r);
  if (!range && res.status === 200) {
    await ca.put(key, res.clone());
    const ks = await ca.keys(); for (const k of ks.slice(0, Math.max(0, ks.length - AUDIO_MAX))) await ca.delete(k);
  }
  return res;
}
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
  // Song audio from storage: keep a copy once it has been loaded in full, so it plays offline.
  if (/\.supabase\.co$/.test(u.hostname) && u.pathname.includes("/storage/v1/object/public/song-audio/")) {
    e.respondWith(audio(r));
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
