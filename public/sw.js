/**
 * Service Worker — IPTV Enterprise PWA
 *
 * Strategy per asset type:
 *   Shell (HTML/JS/CSS)   → Network-first, fall back to cache
 *   Channel logos          → Cache-first (long-lived, CDN assets)
 *   API reads             → Network-only (Firestore handles offline via SDK)
 *   Stream proxy          → Network-only (never cache live stream data)
 */
const SHELL_CACHE  = "iptv-shell-v1";
const LOGO_CACHE   = "iptv-logos-v1";
const OFFLINE_PAGE = "/offline.html";

const SHELL_ASSETS = [
  "/",
  "/search",
  "/favorites",
  "/history",
  "/donate",
  "/offline.html",
  "/manifest.json",
];

// Install: pre-cache shell
self.addEventListener("install", (evt) => {
  evt.waitUntil(
    caches.open(SHELL_CACHE).then((cache) =>
      cache.addAll(SHELL_ASSETS).catch(() => void 0)
    )
  );
  self.skipWaiting();
});

// Activate: clean old caches
self.addEventListener("activate", (evt) => {
  evt.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== SHELL_CACHE && k !== LOGO_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (evt) => {
  const { request } = evt;
  const url = new URL(request.url);

  // Never intercept stream proxy — always live
  if (url.pathname.startsWith("/api/proxy")) return;

  // Never intercept Firestore / Firebase API calls
  if (url.hostname.endsWith("googleapis.com") || url.hostname.endsWith("firebaseio.com")) return;

  // Logo images → cache-first (logos rarely change)
  if (
    request.destination === "image" &&
    !url.hostname.includes("localhost") &&
    !url.pathname.startsWith("/api")
  ) {
    evt.respondWith(
      caches.open(LOGO_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const res = await fetch(request);
          if (res.ok) cache.put(request, res.clone());
          return res;
        } catch {
          return new Response("", { status: 404 });
        }
      })
    );
    return;
  }

  // Navigation & shell → network-first, fall back to shell cache then offline page
  if (request.mode === "navigate") {
    evt.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match(request);
        return cached ?? (await caches.match(OFFLINE_PAGE)) ?? new Response("Offline", { status: 503 });
      })
    );
    return;
  }

  // Static assets (JS/CSS) → stale-while-revalidate
  if (["script", "style", "font"].includes(request.destination)) {
    evt.respondWith(
      caches.open(SHELL_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request).then((res) => {
          if (res.ok) cache.put(request, res.clone());
          return res;
        });
        return cached ?? networkPromise;
      })
    );
  }
});
