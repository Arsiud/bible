// Caches the app, the bundled translations and related passages so it opens offline. Bump VERSION when files change.
// The public Good Tidings Bible app shares this site (arsiud.github.io), so only caches named "bible-" are ours to clear.
const VERSION = "bible-v46";
const FILES = ["./", "index.html", "style.css", "app.js", "chrono.js", "connect.js", "firebase-config.js", "kjv.json", "gtb.json", "web.json", "asv.json", "rst.json", "manifest.json",
               "icon-180.png", "icon-192.png", "icon-512.png",
               "search/topics.json", "search/names.json", "search/words.json",   // topics, names, Hebrew and Greek words
               ...Array.from({ length: 66 }, (_, book) => `xrefs/${book}.json`),     // related passages, for offline
               ...Array.from({ length: 66 }, (_, book) => `gtb-notes/${book}.json`)];  // our translation's notes

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k.startsWith("bible-") && k !== VERSION).map((k) => caches.delete(k)))));
  self.clients.claim();
});

// Network first so updates show up right away; fall back to the cache when offline.
// "no-cache" makes the browser check with the server instead of reusing its own
// 10-minute copy, which otherwise kept old files (like firebase-config.js) around.
// ESV API requests are never cached.
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.hostname === "upload.wikimedia.org" && event.request.method === "GET") return event.respondWith(kidsPicture(event.request));
  if (event.request.method !== "GET" || url.origin !== location.origin) return;
  event.respondWith(
    fetch(event.request.url, { cache: "no-cache" })
      .then((response) => {
        const copy = response.clone();
        caches.open(VERSION).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }))
  );
});

// Kids' Bible pictures (from Wikimedia Commons) never change, so a kept copy is used first. Only the
// newest KEEP_PICTURES are kept (about 150 KB each).
const PICTURES = "kids-pictures", KEEP_PICTURES = 400;
async function kidsPicture(request) {
  const cache = await caches.open(PICTURES);
  const kept = await cache.match(request);
  if (kept) return kept;
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
    const keys = await cache.keys();
    await Promise.all(keys.slice(0, Math.max(0, keys.length - KEEP_PICTURES)).map((k) => cache.delete(k)));
  }
  return response;
}
