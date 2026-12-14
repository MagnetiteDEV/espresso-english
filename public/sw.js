const CACHE = "espresso-shell-__VERSION__";
const DATA = "espresso-data"; // survives app updates; content JSON lives here
const ASSETS = __ASSETS__;
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icons/icon.svg", ...ASSETS];
const CONTENT = ["manifest", "grammar-cards", "grammar-tests", "writing"].map((n) => `./data/${n}.json`);

self.addEventListener("install", (e) => {
  e.waitUntil(Promise.all([
    caches.open(CACHE).then((c) => c.addAll(SHELL)),
    caches.open(DATA).then((c) => c.addAll(CONTENT)),
  ])); // no skipWaiting: an open tab keeps its current version until reload
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== DATA).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (/\/data\/[^/]+\.json$/.test(url.pathname)) {
    // Stale-while-revalidate for content JSON, in the update-proof DATA cache.
    const cache = caches.open(DATA);
    const network = cache.then(async (c) => {
      const res = await fetch(request);
      if (res.ok) await c.put(request, res.clone());
      return res;
    });
    e.waitUntil(network.catch(() => {}));
    e.respondWith(cache.then(async (c) => (await c.match(request)) || network));
    return;
  }
  // Cache-first shell: instant open, offline navigation fallback.
  const key = request.mode === "navigate" ? "./index.html" : request;
  e.respondWith(caches.match(key, { cacheName: CACHE, ignoreVary: true }).then((hit) => hit || fetch(request)));
});
