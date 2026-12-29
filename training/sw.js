// Works offline. Online, it asks the network first so a new version shows up right away;
// if the network is slow (gym basements) it falls back to the saved copy after 2.5 seconds.
const CACHE = "climb-plan-v2";
const FILES = [
  "./", "index.html", "style.css", "app.js", "plan.js", "timer.js", "charts.js", "guide.js", "merge.js", "sync.js",
  "manifest.webmanifest", "icon.svg", "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png",
  "vendor/fonts/archivo.woff2",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith("climb-plan-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req, { cache: "no-cache" }).then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    });
    if (!saved) return net.catch(async () => (req.mode === "navigate" && (await cache.match("index.html"))) || Response.error());
    const slow = new Promise((r) => setTimeout(() => r(saved), 2500));
    e.waitUntil(net.catch(() => {}));
    return Promise.race([net.then((res) => (res.ok ? res : saved)).catch(() => saved), slow]);
  })());
});
