const CACHE = "sesco-draft-survey-v5";
const ASSETS = [
  "./", "./index.html", "./app.js", "./manifest.json",
  "./xlsx.full.min.js", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png",
  "./cairo-arabic.woff2", "./cairo-latin.woff2"
];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(ASSETS.map(u => fetch(u, {cache:'reload'}).then(r => { if(!r.ok) throw new Error(u); return c.put(u, r); })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request, {ignoreSearch:true}).then(hit => hit ||
      fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(()=>{});
        return res;
      }).catch(() => caches.match("./index.html"))
    )
  );
});
