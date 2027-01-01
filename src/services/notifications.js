/**
 * Full Customized Friendly & Funny Device & Background Live Notifications Service.
 * - Routes OS notifications through the active Service Worker (`registration.showNotification`) so
 *   native device notifications with action buttons (`Mark Done`, `+1h Snooze`, `+1 Glass`) work
 *   reliably on Android Chrome PWAs, Desktop Chrome/Edge, and installed iOS Home Screen PWAs!
 * - Syncs a lightweight schedule snapshot to the Service Worker's IndexedDB (`SYNC_SCHEDULE`) and
 *   registers `Periodic Background Sync` (`my2027-mina-check`) + `Background Sync` so reminders,
 *   hydration nudges, habit streak guards, and goal alerts work even when outside the app.
 * - Handles incoming `NOTIFICATION_ACTION` events (both live postMessage and cold-start URL hash).
 */

import { computeHabitStats, getDaySummary, getDueReminders } from "../domain/algorithms.js";
import { evaluateLiveNotifications } from "../domain/minaBrain.js";
import { diffDays, msUntilNextMidnight, todayKey } from "../utils/date.js";
import {
  fireNativeImmediateNotification,
  getNativeExactAlarmStatus,
  getNativeNotificationPermission,
  getNativePendingNotificationCount,
  isNativeAndroidApk,
  openNativeExactAlarmSettings,
  requestNativeNotificationPermission,
  scheduleNativeTestNotification,
  syncNativeAndroidNotifications,
} from "./nativeAndroid.js";

export { openNativeExactAlarmSettings };

export const PERIODIC_SYNC_TAG = "my2027-mina-check";
export const ONE_SHOT_SYNC_TAG = "my2027-mina-sync";

export function notificationsSupported() {
  if (isNativeAndroidApk()) return true;
  return typeof window !== "undefined" && "Notification" in window;
}

export function getNotificationPermission() {
  if (isNativeAndroidApk()) return "prompt";
  if (!notificationsSupported()) return "unsupported";
  return Notification.permission;
}

export async function getActiveSwRegistration() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.ready;
    return reg || null;
  } catch {
    return null;
  }
}

export async function getBackgroundNotificationCapabilities() {
  if (isNativeAndroidApk()) {
    const [perm, exactAlarm, pendingCount] = await Promise.all([
      getNativeNotificationPermission(),
      getNativeExactAlarmStatus(),
      getNativePendingNotificationCount(),
    ]);
    return {
      supported: true,
      permission: perm === "granted" ? "granted" : perm,
      exactAlarm,
      pendingCount,
      swReady: true,
      periodicSyncSupported: true,
      periodicSyncActive: perm === "granted",
      standalone: true,
      nativeAndroid: true,
    };
  }
  const supported = notificationsSupported();
  const permission = getNotificationPermission();
  const reg = await getActiveSwRegistration();
  const swReady = Boolean(reg);
  const periodicSyncSupported = Boolean(reg && "periodicSync" in reg);
  const standalone =
    typeof window !== "undefined" &&
    (window.matchMedia?.("(display-mode: standalone)")?.matches || window.navigator?.standalone === true);

  let periodicSyncActive = false;
  if (periodicSyncSupported) {
    try {
      const tags = await reg.periodicSync.getTags();
      periodicSyncActive = tags.includes(PERIODIC_SYNC_TAG);
    } catch {
      periodicSyncActive = false;
    }
  }

  return {
    supported,
    permission,
    swReady,
    periodicSyncSupported,
    periodicSyncActive,
    standalone,
  };
}

/**
 * Registers OS-level Periodic Background Sync (15-min interval) & Background Sync on installed PWAs.
 */
export async function registerBackgroundNotificationSync() {
  const reg = await getActiveSwRegistration();
  if (!reg) return { periodic: false, sync: false };

  let periodic = false;
  let sync = false;

  if ("periodicSync" in reg) {
    try {
      const perm = await navigator.permissions?.query?.({ name: "periodic-background-sync" }).catch(() => null);
      if (!perm || perm.state === "granted") {
        await reg.periodicSync.register(PERIODIC_SYNC_TAG, {
          minInterval: 15 * 60 * 1000,
        });
        periodic = true;
      }
    } catch {
      periodic = false;
    }
  }

  if ("sync" in reg) {
    try {
      await reg.sync.register(ONE_SHOT_SYNC_TAG);
      sync = true;
    } catch {
      sync = false;
    }
  }

  return { periodic, sync };
}

export async function requestNotificationPermission() {
  if (isNativeAndroidApk()) {
    return requestNativeNotificationPermission();
  }
  if (!notificationsSupported()) return "unsupported";
  const result = await Notification.requestPermission();
  if (result === "granted") {
    await registerBackgroundNotificationSync();
  }
  return result;
}

/**
 * Pure schedule snapshot builder synced into the Service Worker's IndexedDB so the SW can
 * evaluate reminders, hydration, habit streaks, goals, and evening check-ins while backgrounded.
 */
export function buildSwScheduleSnapshot(state, ui, sentKeys = new Set(), now = new Date()) {
  const today = ui?.today || todayKey(now);
  const summary = getDaySummary(state, today, today);
  const waterGoal = Number(state.profile?.waterGoal) || 8;

  const habitsAtRisk = (state.habits || [])
    .map((h) => ({ h, st: computeHabitStats(h, today) }))
    .filter(({ st }) => !st.doneToday && st.currentStreak >= 1)
    .map(({ h, st }) => ({ id: h.id, name: h.name, streak: st.currentStreak }));

  const upcomingGoals = (state.goals || [])
    .filter((g) => !g.completed && g.deadline)
    .map((g) => ({
      id: g.id,
      title: g.title,
      progress: g.progress,
      daysLeft: diffDays(today, g.deadline),
    }))
    .filter((g) => g.daysLeft >= 0 && g.daysLeft <= 1);

  return {
    todayKey: today,
    waterToday: summary.water,
    waterGoal,
    eveningIncomplete: !summary.mood && !summary.reflection.trim(),
    habitsAtRisk,
    upcomingGoals,
    reminders: (state.reminders || [])
      .filter((r) => !r.done)
      .map((r) => ({
        id: r.id,
        text: r.text,
        at: r.at,
        done: Boolean(r.done),
        notified: Boolean(r.notified),
        snoozedUntil: r.snoozedUntil || 0,
      })),
    prefs: state.profile?.notifications || {
      enabled: true,
      sound: true,
      hydrationNudges: true,
      streakGuard: true,
      goalAlerts: true,
      eveningCheckin: true,
    },
    sentKeys: [...sentKeys].slice(-120),
    updatedAt: Date.now(),
  };
}

export async function syncScheduleToServiceWorker(state, ui, sentKeys = new Set()) {
  if (isNativeAndroidApk()) {
    return syncNativeAndroidNotifications(state, ui);
  }
  const reg = await getActiveSwRegistration();
  const worker = reg?.active || navigator.serviceWorker?.controller;
  if (!worker) return false;
  try {
    worker.postMessage({
      type: "SYNC_SCHEDULE",
      payload: buildSwScheduleSnapshot(state, ui, sentKeys),
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Fires a real OS device notification — preferring ServiceWorkerRegistration.showNotification()
 * so it works reliably on Android Chrome installed PWAs, Desktop, and iOS Home Screen PWAs!
 */
export async function fireBrowserNotification(title, body, meta = {}) {
  if (isNativeAndroidApk()) {
    return fireNativeImmediateNotification(title, body, meta);
  }
  if (!notificationsSupported() || Notification.permission !== "granted") return false;

  const reg = await getActiveSwRegistration();
  if (reg && typeof reg.showNotification === "function") {
    try {
      const actions = [];
      if (meta.kind === "reminder") {
        actions.push({ action: "rem-done", title: "✓ Mark Done" });
        actions.push({ action: "snooze", title: "⏰ +1h Snooze" });
      } else if (meta.kind === "water") {
        actions.push({ action: "add-water", title: "💧 +1 Glass" });
      } else {
        actions.push({ action: "open", title: "🐾 Open MY 2027" });
      }

      await reg.showNotification(title, {
        body,
        icon: "./icons/icon-192.png",
        badge: "./icons/icon-192.png",
        tag: meta.key || `my2027-${Date.now()}`,
        vibrate: [120, 60, 120],
        requireInteraction: meta.kind === "reminder",
        data: {
          key: meta.key || "",
          kind: meta.kind || "info",
          actionType: meta.actionType || "open",
          target: meta.target || "Home",
          targetId: meta.targetId || "",
        },
        actions,
      });
      return true;
    } catch {
      // Fall through to legacy Notification API
    }
  }

  try {
    new Notification(title, {
      body,
      icon: "./icons/icon-192.png",
      badge: "./icons/icon-192.png",
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Schedules a 5-second delayed device notification via the Service Worker so the user can
 * minimize/leave the app and verify real background OS notification delivery!
 */
export async function scheduleBackgroundTestNotification(delayMs = 5000) {
  if (isNativeAndroidApk()) {
    return scheduleNativeTestNotification(delayMs);
  }
  if (!notificationsSupported()) return { ok: false, reason: "unsupported" };
  if (Notification.permission !== "granted") {
    const perm = await requestNotificationPermission();
    if (perm !== "granted") return { ok: false, reason: perm };
  }
  const reg = await getActiveSwRegistration();
  const worker = reg?.active || navigator.serviceWorker?.controller;
  if (worker) {
    worker.postMessage({ type: "SCHEDULE_TEST_DELAY", delayMs });
    return { ok: true, via: "service-worker" };
  }
  setTimeout(() => {
    fireBrowserNotification(
      "Luka Background Test! 🐾",
      "Purrfect! Your device notifications are active and watching over 2027!"
    );
  }, delayMs);
  return { ok: true, via: "window-timer" };
}

/**
 * Parses any cold-start notification click hash (`#notif-action&action=...&target=...&id=...`)
 * AND listens for live SW `NOTIFICATION_ACTION` postMessages.
 */
export function parseNotificationActionHash(hashStr = "") {
  const raw = String(hashStr || "");
  if (!raw.startsWith("#notif-action")) return null;
  const query = raw.replace(/^#notif-action&?/, "");
  const params = new URLSearchParams(query);
  const action = params.get("action") || "open";
  return {
    action,
    target: params.get("target") || "Home",
    targetId: params.get("id") || "",
  };
}

export function listenForNotificationActions(onAction) {
  if (typeof window === "undefined" || typeof onAction !== "function") return () => {};

  // 1. Cold-boot check if launched from a background OS notification tap!
  const initial = parseNotificationActionHash(window.location.hash);
  if (initial) {
    try {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    } catch {
      // Ignore history restriction
    }
    setTimeout(() => onAction(initial), 80);
  }

  // 2. Live SW message when user taps a notification while app is in background
  const onSwMessage = (event) => {
    if (event.data?.type === "NOTIFICATION_ACTION" && event.data.payload) {
      onAction(event.data.payload);
    }
  };
  navigator.serviceWorker?.addEventListener?.("message", onSwMessage);

  return () => {
    navigator.serviceWorker?.removeEventListener?.("message", onSwMessage);
  };
}

/**
 * Plays a soft, pleasant synthesized crystalline cat-bell chime using Web Audio API.
 */
export function playCatBellChime() {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [880, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.4);
    });
    setTimeout(() => ctx.close?.(), 700);
  } catch {
    // Ignore autoplay restriction errors silently
  }
}

export function startSchedulers({
  onClockTick,
  getStore,
  onDueReminders,
  onLiveNotices,
  onMidnight,
  onNotificationAction,
}) {
  let tickCount = 0;
  const sentSmartKeys = new Set();

  let syncDebounceTimer = null;
  const pushSwSnapshot = ({ immediate = false } = {}) => {
    const run = () => {
      const store = getStore();
      if (store) syncScheduleToServiceWorker(store.state, store.ui, sentSmartKeys);
    };
    if (immediate) {
      clearTimeout(syncDebounceTimer);
      syncDebounceTimer = null;
      run();
      return;
    }
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = setTimeout(run, 420);
  };

  const checkDue = () => {
    const store = getStore();
    if (!store) return;
    const due = getDueReminders(store.state.reminders, Date.now());
    if (due.length > 0) {
      for (const rem of due) {
        const effMs = rem.snoozedUntil && rem.snoozedUntil > new Date(rem.at).getTime()
          ? rem.snoozedUntil
          : new Date(rem.at).getTime();
        sentSmartKeys.add(`rem:${rem.id}:${effMs}`);
        fireBrowserNotification(
          "Luka Reminder Bell! 🐾",
          `Don't make Luka hiss — time for: ${rem.text}`,
          { kind: "reminder", key: `rem:${rem.id}:${effMs}`, actionType: "rem-done", target: "Reminders", targetId: rem.id }
        );
      }
      if (store.state.profile?.notifications?.sound !== false) {
        playCatBellChime();
      }
      onDueReminders(due);
      pushSwSnapshot();
    }
  };

  const checkSmartNudges = () => {
    const store = getStore();
    if (!store) return;
    const notices = evaluateLiveNotifications(store.state, store.ui, new Date(), sentSmartKeys)
      .filter((n) => n.kind !== "reminder");
    if (notices.length > 0) {
      for (const n of notices) {
        sentSmartKeys.add(n.key);
        fireBrowserNotification(n.title, n.body, n);
      }
      if (store.state.profile?.notifications?.sound !== false) {
        playCatBellChime();
      }
      onLiveNotices?.(notices);
      pushSwSnapshot();
    }
  };

  onClockTick(new Date());
  checkDue();
  pushSwSnapshot();
  if (getNotificationPermission() === "granted") {
    registerBackgroundNotificationSync();
  }

  const stopActionListener = listenForNotificationActions((payload) => {
    onNotificationAction?.(payload);
    pushSwSnapshot();
  });

  // Gentle initial check for missing items 3.5s after boot
  const bootNudgeTimer = setTimeout(checkSmartNudges, 3500);

  const intervalId = setInterval(() => {
    onClockTick(new Date());
    tickCount += 1;
    if (tickCount % 5 === 0) checkDue();
    if (tickCount % 30 === 0) checkSmartNudges();
  }, 1000);

  const onVisibility = () => {
    if (typeof document === "undefined") return;
    if (document.visibilityState === "visible") {
      onClockTick(new Date());
      checkDue();
      checkSmartNudges();
      pushSwSnapshot({ immediate: true });
    } else if (!isNativeAndroidApk()) {
      // Flush latest schedule to Web PWA Service Worker the instant user minimizes/leaves the tab!
      pushSwSnapshot({ immediate: true });
    }
  };
  const onPageHide = () => {
    if (!isNativeAndroidApk()) pushSwSnapshot({ immediate: true });
  };

  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", onVisibility);
  }
  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", onPageHide);
  }

  let midnightTimer = null;
  const scheduleMidnight = () => {
    midnightTimer = setTimeout(() => {
      sentSmartKeys.clear();
      onMidnight();
      pushSwSnapshot();
      scheduleMidnight();
    }, msUntilNextMidnight());
  };
  scheduleMidnight();

  return {
    syncNow: pushSwSnapshot,
    stop: () => {
      stopActionListener();
      clearTimeout(syncDebounceTimer);
      clearTimeout(bootNudgeTimer);
      clearInterval(intervalId);
      if (midnightTimer) clearTimeout(midnightTimer);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibility);
      }
      if (typeof window !== "undefined") {
        window.removeEventListener("pagehide", onPageHide);
      }
    },
  };
}
