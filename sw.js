/**
 * Service Worker for MY 2027 • Witch's Black Cat Dashboard (PWA).
 * - Enables native browser installability on Desktop Chrome/Edge, Android Chrome, and iOS Safari.
 * - Uses relative paths so it works both at root and on GitHub Pages project subpaths.
 * - Stale-While-Revalidate for app shell assets; network-only for Firebase & Weather APIs.
 */

const CACHE_NAME = "my2027-shell-v7";
const FONT_CACHE = "my2027-fonts-v1";

const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./favicon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./styles/app.css",
  "./src/main.js",
  "./src/core/store.js",
  "./src/domain/algorithms.js",
  "./src/domain/minaBrain.js",
  "./src/domain/schema.js",
  "./src/domain/templates.js",
  "./src/services/firebaseSync.js",
  "./src/services/notifications.js",
  "./src/services/pwa.js",
  "./src/services/storage.js",
  "./src/services/weather.js",
  "./src/utils/date.js",
  "./src/utils/format.js",
  "./src/utils/image.js",
  "./src/views/branchBorders.js",
  "./src/views/calendarView.js",
  "./src/views/catSpirit.js",
  "./src/views/components.js",
  "./src/views/forestBackdrop.js",
  "./src/views/goalsView.js",
  "./src/views/habitsView.js",
  "./src/views/homeView.js",
  "./src/views/icons.js",
  "./src/views/journalView.js",
  "./src/views/moneyView.js",
  "./src/views/moodView.js",
  "./src/views/profileView.js",
  "./src/views/progressView.js",
  "./src/views/remindersView.js",
  "./src/views/timePicker.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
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
            .filter((k) => k !== CACHE_NAME && k !== FONT_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Never cache Firebase, Firestore, IdentityToolkit, or live Open-Meteo API calls
  if (
    url.hostname.includes("googleapis.com") ||
    url.hostname.includes("firebaseio.com") ||
    url.hostname.includes("open-meteo.com") ||
    (url.hostname.includes("gstatic.com") && url.pathname.includes("/firebasejs/"))
  ) {
    return;
  }

  // Cache-first for Google Fonts stylesheets & font binaries
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    event.respondWith(
      caches.open(FONT_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const fresh = await fetch(request);
          if (fresh.ok) cache.put(request, fresh.clone());
          return fresh;
        } catch {
          return cached || Response.error();
        }
      })
    );
    return;
  }

  // Same-origin navigation & app shell: Stale-While-Revalidate + offline index fallback
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((res) => {
            if (res && res.ok && res.type === "basic") {
              cache.put(request, res.clone());
            }
            return res;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(networkPromise);
          return cached;
        }

        const networkRes = await networkPromise;
        if (networkRes) return networkRes;

        if (request.mode === "navigate") {
          return (await cache.match("./index.html")) || Response.error();
        }
        return Response.error();
      })
    );
  }
});
