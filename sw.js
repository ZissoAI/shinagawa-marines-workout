/* =========================================================
   Shinagawa Marines Workout Timer — Offline-First SW
   Cloudflare Workers / Pages redirect-safe implementation
   ========================================================= */

const CACHE_NAME = "shinagawa-marines-timer-v15";
const ASSETS = [
  "./",
  "./styles.css",
  "./exercises.js",
  "./timer-engine.js",
  "./qr.js",
  "./audio.js",
  "./timer-worker.js",
  "./app.js",
  "./manifest.webmanifest",
  "./icons/marines-logo.png",
  "./icons/favicon-64.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

/**
 * Navigation responses served by a Service Worker must never have
 * `response.redirected === true` (Cloudflare redirects /index.html -> /),
 * otherwise Chrome/Safari aborts navigation with ERR_FAILED.
 */
async function toCleanResponse(response) {
  if (!response || !response.redirected) return response;
  const body = await response.blob();
  const headers = new Headers(response.headers);
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) => {
        await Promise.all(
          ASSETS.map(async (asset) => {
            const req = new Request(asset, { cache: "reload" });
            const res = await fetch(req);
            if (!res || !res.ok) {
              throw new Error(`Failed to precache required asset: ${asset} (${res ? res.status : "no response"})`);
            }
            const clean = await toCleanResponse(res);
            await cache.put(asset, clean);
          })
        );
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Navigation requests (including legacy /index.html PWA shortcuts):
  // Always fetch "/" cleanly (avoiding Cloudflare /index.html -> / redirect)
  // and fall back to cached "./" when offline.
  if (event.request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const rootRes = await fetch("./", { cache: "no-cache" });
          if (rootRes && rootRes.ok) {
            const clean = await toCleanResponse(rootRes);
            const cache = await caches.open(CACHE_NAME);
            cache.put("./", clean.clone()).catch(() => {});
            return clean;
          }
        } catch {
          // Offline fallback below
        }
        const cachedRoot = await caches.match("./");
        if (cachedRoot) return toCleanResponse(cachedRoot);
        return fetch(event.request);
      })()
    );
    return;
  }

  // Static assets: Cache-first with background refresh, never caching redirects
  // and never falling back to HTML for non-navigation assets.
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) {
        fetch(event.request)
          .then(async (res) => {
            if (res && res.ok && !res.redirected && res.type === "basic") {
              const cache = await caches.open(CACHE_NAME);
              cache.put(event.request, res.clone());
            }
          })
          .catch(() => {});
        return cached;
      }
      return fetch(event.request)
        .then(async (res) => {
          if (res && res.ok && !res.redirected && res.type === "basic") {
            const cache = await caches.open(CACHE_NAME);
            cache.put(event.request, res.clone());
          }
          return res;
        })
        .catch(() => Response.error());
    })
  );
});
