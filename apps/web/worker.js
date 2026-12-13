// The build prepends version and urls. Let open tabs finish on the old version.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        cache.addAll(urls.map((url) => new Request(url, { cache: "reload" }))),
      ),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("conecta-lima-") && key !== version)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (event) => {
  const { origin, pathname } = new URL(event.request.url);
  if (event.request.method !== "GET" || origin !== self.location.origin) return;
  const key = pathname === "/" ? "/index.html" : pathname;
  if (!urls.includes(key)) return;
  event.respondWith(
    caches
      .open(version)
      .then((cache) => cache.match(key))
      .then((hit) => hit || fetch(event.request)),
  );
});
