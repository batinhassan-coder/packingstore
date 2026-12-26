// Offline support. Change the version number to clear old saved files.
const VERSION = "v1";
const SHELL = `shell-${VERSION}`;
const IMAGES = `images-${VERSION}`;
const MAX_IMAGES = 200;

const FIREBASE = "https://www.gstatic.com/firebasejs/10.12.2/";
const PRECACHE = [
  "./", "./index.html", "./style.css", "./js/catalog.js", "./logo.png", "./logo1.jpeg", "./carton.jpeg",
  FIREBASE + "firebase-app.js",
  FIREBASE + "firebase-firestore.js",
  FIREBASE + "firebase-app-check.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL)
      .then((cache) => Promise.allSettled(PRECACHE.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => /^(shell|images)-/.test(k) && k !== SHELL && k !== IMAGES).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// Your own files: newest from the internet first, saved copy when offline.
async function networkFirst(request) {
  const cache = await caches.open(SHELL);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (err) {
    const saved = await cache.match(request, { ignoreSearch: request.mode === "navigate" });
    if (saved) return saved;
    throw err;
  }
}

// Libraries, fonts and photos: saved copy first.
async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const saved = await cache.match(request.url);
  if (saved) return saved;
  let response;
  try {
    response = await fetch(request.url, { mode: "cors", credentials: "omit" });
  } catch {
    return fetch(request);
  }
  if (response.ok) {
    await cache.put(request.url, response.clone());
    if (cacheName === IMAGES) {
      const keys = await cache.keys();
      await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_IMAGES)).map((k) => cache.delete(k)));
    }
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    event.respondWith(networkFirst(request));
  } else if (url.hostname === "ik.imagekit.io") {
    event.respondWith(cacheFirst(request, IMAGES));
  } else if (
    request.url.startsWith(FIREBASE) ||
    ["cdnjs.cloudflare.com", "cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com"].includes(url.hostname)
  ) {
    event.respondWith(cacheFirst(request, SHELL));
  }
  // Firestore and reCAPTCHA requests are left alone.
});