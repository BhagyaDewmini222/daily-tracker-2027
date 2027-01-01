/**
 * Service Worker for MY 2027 • Witch's Black Cat Dashboard (PWA).
 * - Enables native browser installability on Desktop Chrome/Edge, Android Chrome, and iOS Safari.
 * - Background Device Notification Engine:
 *   - Persists reminder/hydration/habit/goal schedule snapshots in IndexedDB (`my2027_notif_db`).
 *   - Delivers native OS device notifications via `registration.showNotification` (works on Android,
 *     Desktop, and installed iOS Home Screen PWAs — even when minimized/backgrounded!).
 *   - Handles `periodicsync`, `sync`, `push`, imminent SW timers, and interactive `notificationclick`
 *     actions (`Mark Done`, `+1h Snooze`, `+1 Glass`, `Open App`) to launch or focus the PWA.
 */

const CACHE_NAME = "my2027-shell-v21";
const FONT_CACHE = "my2027-fonts-v1";
const IDB_NAME = "my2027_notif_db";
const IDB_STORE = "kv";
const SCHEDULE_KEY = "schedule_snapshot";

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
  "./src/domain/intelligence.js",
  "./src/domain/lukaEnglishCoach.js",
  "./src/domain/minaBrain.js",
  "./src/domain/schema.js",
  "./src/domain/templates.js",
  "./src/services/apkRuntimeConfig.js",
  "./src/services/firebaseSync.js",
  "./src/services/lukaAgentActions.js",
  "./src/services/lukaNvidiaAi.js",
  "./src/services/lukaVoice.js",
  "./src/services/nativeAndroid.js",
  "./src/services/notifications.js",
  "./src/services/pwa.js",
  "./src/services/storage.js",
  "./src/services/weather.js",
  "./src/utils/date.js",
  "./src/utils/format.js",
  "./src/utils/image.js",
  "./src/utils/mobilePerf.js",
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
  "./src/views/permissionOnboarding.js",
  "./src/views/profileView.js",
  "./src/views/progressView.js",
  "./src/views/remindersView.js",
  "./src/views/timePicker.js",
];

let memorySnapshot = null;
const scheduledAlarmTimers = new Map();

/* ---------------- IndexedDB Persistence for Background SW ----------------- */

function openSwDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return resolve(null);
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readScheduleSnapshot() {
  try {
    const db = await openSwDb();
    if (!db) return memorySnapshot;
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(SCHEDULE_KEY);
      req.onsuccess = () => resolve(req.result || memorySnapshot);
      req.onerror = () => resolve(memorySnapshot);
    });
  } catch {
    return memorySnapshot;
  }
}

async function writeScheduleSnapshot(snapshot) {
  memorySnapshot = snapshot;
  try {
    const db = await openSwDb();
    if (!db) return;
    await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(snapshot, SCHEDULE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Keep memorySnapshot fallback
  }
}

/* --------------- Background Schedule Evaluation & Delivery ---------------- */

function getLocalTodayKey(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function buildDeviceNotifOptions(item) {
  const actions = [];
  if (item.kind === "reminder") {
    actions.push({ action: "rem-done", title: "✓ Mark Done" });
    actions.push({ action: "snooze", title: "⏰ +1h Snooze" });
  } else if (item.kind === "water") {
    actions.push({ action: "add-water", title: "💧 +1 Glass" });
    actions.push({ action: "open", title: "Open MY 2027" });
  } else if (item.kind === "streak") {
    actions.push({ action: "toggle-habit", title: "🔥 Check Off" });
    actions.push({ action: "open", title: "Open Habits" });
  } else {
    actions.push({ action: "open", title: "🐾 Open MY 2027" });
  }

  return {
    body: item.body || "Luka has a gentle reminder for you! 🐾",
    icon: "./icons/icon-192.png",
    badge: "./icons/icon-192.png",
    tag: item.key || `my2027-${Date.now()}`,
    renotify: Boolean(item.renotify),
    vibrate: [120, 60, 120],
    requireInteraction: item.kind === "reminder",
    data: {
      key: item.key || "",
      kind: item.kind || "info",
      actionType: item.actionType || "open",
      target: item.target || "Home",
      targetId: item.targetId || "",
      url: "./",
    },
    actions,
  };
}

async function showDeviceNotification(item) {
  if (!self.registration || typeof self.registration.showNotification !== "function") return false;
  try {
    await self.registration.showNotification(
      item.title || "MY 2027 • Luka 🐾",
      buildDeviceNotifOptions(item)
    );
    return true;
  } catch {
    return false;
  }
}

function evaluateBackgroundSchedule(snapshot, now = new Date()) {
  if (!snapshot || snapshot.prefs?.enabled === false) return [];
  const nowMs = now.getTime();
  const today = getLocalTodayKey(now);
  const hour = now.getHours();
  const sent = new Set(snapshot.sentKeys || []);
  const dueItems = [];

  // 1. Scheduled User Reminders (highest priority!)
  for (const r of snapshot.reminders || []) {
    if (r.done || r.notified) continue;
    const baseMs = new Date(r.at).getTime();
    if (!Number.isFinite(baseMs)) continue;
    const effMs = r.snoozedUntil && r.snoozedUntil > baseMs ? r.snoozedUntil : baseMs;
    const key = `rem:${r.id}:${effMs}`;
    if (effMs <= nowMs && !sent.has(key)) {
      dueItems.push({
        key,
        kind: "reminder",
        title: "Luka Reminder Bell! 🐾",
        body: `Don't make Luka hiss — time for: ${r.text}`,
        actionType: "rem-done",
        target: "Reminders",
        targetId: r.id,
        renotify: true,
      });
    }
  }

  // Only run same-day smart nudges if snapshot is from today
  if (snapshot.todayKey === today) {
    const waterGoal = Number(snapshot.waterGoal) || 8;
    const waterToday = Number(snapshot.waterToday) || 0;

    if (snapshot.prefs?.hydrationNudges !== false) {
      const slot = hour >= 18 ? "eve" : hour >= 14 ? "aft" : hour >= 11 ? "mid" : null;
      const minExp =
        slot === "eve" ? Math.ceil(waterGoal * 0.75) : slot === "aft" ? Math.ceil(waterGoal * 0.5) : 2;
      if (slot && waterToday < minExp) {
        const key = `water:${today}:${slot}`;
        if (!sent.has(key)) {
          dueItems.push({
            key,
            kind: "water",
            title: "Hydration Check 💧",
            body: `Only ${waterToday}/${waterGoal} glasses today! Even a black cat says go sip some water!`,
            actionType: "add-water",
            target: "Home",
          });
        }
      }
    }

    if (snapshot.prefs?.streakGuard !== false && hour >= 18) {
      const atRisk = (snapshot.habitsAtRisk || [])[0];
      if (atRisk) {
        const key = `streak:${today}:${atRisk.id}`;
        if (!sent.has(key)) {
          dueItems.push({
            key,
            kind: "streak",
            title: `Save your ${atRisk.streak}-day streak! 🔥`,
            body: `"${atRisk.name}" isn't checked off yet — tap to keep your streak alive!`,
            actionType: "toggle-habit",
            target: "Habits",
            targetId: atRisk.id,
          });
        }
      }
    }

    if (snapshot.prefs?.goalAlerts !== false) {
      const g = (snapshot.upcomingGoals || [])[0];
      if (g) {
        const key = `goal:${today}:${g.id}`;
        if (!sent.has(key)) {
          dueItems.push({
            key,
            kind: "goal",
            title: g.daysLeft === 0 ? "Goal Due Today! 🎯" : "Goal Due Tomorrow! 🎯",
            body: `"${g.title}" is at ${g.progress}%. Never give up — one more push!`,
            actionType: "navigate",
            target: "Goals",
            targetId: g.id,
          });
        }
      }
    }

    if (snapshot.prefs?.eveningCheckin !== false && hour >= 19 && snapshot.eveningIncomplete) {
      const key = `evening:${today}`;
      if (!sent.has(key)) {
        dueItems.push({
          key,
          kind: "checkin",
          title: "Moonlight Check-in 🌙",
          body: "How's your heart tonight? Tap to log your mood or a 2-line journal note!",
          actionType: "navigate",
          target: "Mood",
        });
      }
    }
  }

  return dueItems;
}

async function runBackgroundNotificationCheck(now = new Date()) {
  const snapshot = await readScheduleSnapshot();
  if (!snapshot) return 0;
  const due = evaluateBackgroundSchedule(snapshot, now);
  if (!due.length) return 0;

  const sentSet = new Set(snapshot.sentKeys || []);
  let delivered = 0;
  for (const item of due) {
    const ok = await showDeviceNotification(item);
    if (ok) {
      sentSet.add(item.key);
      delivered += 1;
    }
  }
  if (delivered > 0) {
    snapshot.sentKeys = [...sentSet].slice(-120);
    await writeScheduleSnapshot(snapshot);
  }
  return delivered;
}

function armImminentSwTimers(snapshot) {
  for (const timer of scheduledAlarmTimers.values()) clearTimeout(timer);
  scheduledAlarmTimers.clear();
  if (!snapshot || snapshot.prefs?.enabled === false) return;

  const nowMs = Date.now();
  const MAX_TIMER_MS = 30 * 60 * 1000; // schedule reminders due within 30m while SW stays alive
  for (const r of snapshot.reminders || []) {
    if (r.done || r.notified) continue;
    const baseMs = new Date(r.at).getTime();
    if (!Number.isFinite(baseMs)) continue;
    const effMs = r.snoozedUntil && r.snoozedUntil > baseMs ? r.snoozedUntil : baseMs;
    const delay = effMs - nowMs;
    if (delay > 500 && delay <= MAX_TIMER_MS) {
      const timerId = setTimeout(() => {
        scheduledAlarmTimers.delete(r.id);
        runBackgroundNotificationCheck(new Date());
      }, delay);
      scheduledAlarmTimers.set(r.id, timerId);
    }
  }
}

/* --------------------- SW Install, Activate & Messages -------------------- */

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
  const msg = event.data;
  if (!msg || typeof msg !== "object") return;

  if (msg.type === "SKIP_WAITING") {
    self.skipWaiting();
    return;
  }

  if (msg.type === "SYNC_SCHEDULE" && msg.payload) {
    event.waitUntil(
      (async () => {
        const prev = await readScheduleSnapshot();
        const mergedSent = new Set([...(prev?.sentKeys || []), ...(msg.payload.sentKeys || [])]);
        const next = { ...msg.payload, sentKeys: [...mergedSent].slice(-120) };
        await writeScheduleSnapshot(next);
        armImminentSwTimers(next);
      })()
    );
    return;
  }

  if (msg.type === "SHOW_DEVICE_NOTIFICATION" && msg.payload) {
    event.waitUntil(showDeviceNotification(msg.payload));
    return;
  }

  if (msg.type === "SCHEDULE_TEST_DELAY") {
    const delayMs = Math.min(30000, Math.max(1000, Number(msg.delayMs) || 5000));
    event.waitUntil(
      new Promise((resolve) => {
        setTimeout(async () => {
          await showDeviceNotification({
            key: `bg-test:${Date.now()}`,
            kind: "test",
            title: "Luka Background Device Alert! 🐾",
            body: "Purrfect! Even when you're outside MY 2027, Luka's device notifications reach you!",
            actionType: "navigate",
            target: "Home",
            renotify: true,
          });
          resolve();
        }, delayMs);
      })
    );
    return;
  }

  if (msg.type === "CHECK_BACKGROUND_NOW") {
    event.waitUntil(runBackgroundNotificationCheck(new Date()));
  }
});

/* ---------------- Background Sync, Periodic Sync & Push ------------------- */

self.addEventListener("periodicsync", (event) => {
  if (event.tag === "my2027-mina-check") {
    event.waitUntil(runBackgroundNotificationCheck(new Date()));
  }
});

self.addEventListener("sync", (event) => {
  if (event.tag === "my2027-mina-sync") {
    event.waitUntil(runBackgroundNotificationCheck(new Date()));
  }
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "MY 2027 • Luka 🐾",
    body: "Luka has an update for your 2027 rituals!",
    kind: "push",
    actionType: "navigate",
    target: "Home",
  };
  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    }
  } catch {
    if (event.data) payload.body = event.data.text();
  }
  event.waitUntil(showDeviceNotification(payload));
});

/* ------------------ Interactive Device Notification Click ----------------- */

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const clickedAction = event.action || data.actionType || "open";
  const payload = {
    action: clickedAction,
    target: data.target || "Home",
    targetId: data.targetId || "",
    key: data.key || "",
  };

  const hashParams = new URLSearchParams({
    action: payload.action,
    target: payload.target,
    id: payload.targetId,
  }).toString();
  const targetUrl = new URL(`./#notif-action&${hashParams}`, self.location.origin + self.location.pathname).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ("focus" in client) {
          client.postMessage({ type: "NOTIFICATION_ACTION", payload });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});

/* ------------------------- Offline Caching Fetch -------------------------- */

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Never cache Firebase, Firestore, IdentityToolkit, IP-location, or live Open-Meteo API calls
  if (
    url.hostname.includes("googleapis.com") ||
    url.hostname.includes("firebaseio.com") ||
    url.hostname.includes("open-meteo.com") ||
    url.hostname.includes("ipwho.is") ||
    url.hostname.includes("integrate.api.nvidia.com") ||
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
