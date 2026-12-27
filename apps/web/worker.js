// The build prepends version and urls. Let open tabs finish on the old version.
const home = new URL("index.html", self.location).href;
const files = new Set(urls.map((url) => new URL(url, self.location).href));
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        cache.addAll(
          [...files].map((url) => new Request(url, { cache: "reload" })),
        ),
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
// The page asks for this on start. Other open tabs still need the old files.
self.addEventListener("message", (event) => {
  if (event.data !== "activate") return;
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((open) => open.length <= 1 && self.skipWaiting()),
  );
});
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const { origin, pathname } = new URL(event.request.url);
  const url = origin + pathname;
  const key = url === new URL("./", home).href ? home : url;
  if (!files.has(key)) return;
  event.respondWith(
    caches
      .open(version)
      .then((cache) => cache.match(key))
      .then((hit) => hit || fetch(event.request)),
  );
});
