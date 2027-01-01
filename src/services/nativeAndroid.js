/**
 * Native Android APK Bridge (Capacitor 6 — Zero-Build Native ES Module Safe).
 * - Automatically activates ONLY when running inside the standalone MY 2027 Android APK
 *   (`window.Capacitor?.isNativePlatform?.() === true`). Zero overhead on regular web browsers!
 * - Drives native Android `AlarmManager` Local Notifications (fires even when app is swiped closed!),
 *   guarantees Android 8+ NotificationChannel creation before EVERY schedule, protects test & immediate
 *   alarms from reconciliation cancellation, serializes concurrent syncs, supports Android 14
 *   Exact Alarms (`USE_EXACT_ALARM` + `SCHEDULE_EXACT_ALARM`), and schedules user reminders,
 *   upcoming timetable blocks, goal deadlines, hydration, streak guard, and evening check-ins!
 */

import { diffDays, todayKey } from "../utils/date.js";

export const ANDROID_NOTIF_CHANNEL_ID = "my2027_mina_alerts";
export const ANDROID_TEST_NOTIF_ID = 2027999;
export const ANDROID_IMMEDIATE_BASE_ID = 2028000;

let channelReadyPromise = null;
let syncChain = Promise.resolve(false);
let immediateSeq = 0;

export function isNativeAndroidApk(win = typeof window !== "undefined" ? window : null) {
  return Boolean(win?.Capacitor?.isNativePlatform?.());
}

function getCapPlugin(name, win = typeof window !== "undefined" ? window : null) {
  if (!win) return null;
  return win.Capacitor?.Plugins?.[name] || null;
}

/**
 * Deterministic positive 31-bit integer ID for Android NotificationManager.
 * Kept strictly in [1000, 1999999999] so it NEVER collides with reserved test/immediate IDs (>= 2027000).
 */
export function stableNotifId(str) {
  let h = 2166136261;
  const s = String(str || "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (Math.abs(h) % 2000000) + 1000;
}

/**
 * Parses a timetable start time string (e.g. "07:30 AM", "07:30–09:00 AM", "18:00") into a local Date today.
 */
export function parseRoutineStartTimeMs(timeStr, now = new Date()) {
  const s = String(timeStr || "").trim().toUpperCase();
  if (!s) return null;
  const m = s.match(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/);
  if (!m) return null;
  let hour = Number(m[1]);
  const minute = Math.min(59, Math.max(0, Number(m[2] || 0)));
  let period = m[3] || "";
  if (!period) {
    // Check if an end-range period is present like "07:30–09:00 AM"
    const tail = s.match(/\b(AM|PM)\b/);
    if (tail) period = tail[1];
  }
  if (period === "PM" && hour < 12) hour += 12;
  else if (period === "AM" && hour === 12) hour = 0;
  if (hour < 0 || hour > 23) return null;

  const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0, 0);
  return dt.getTime();
}

/**
 * Guarantees Android 8+ NotificationChannel exists BEFORE any schedule() call.
 */
export async function ensureNativeNotificationChannel(LN = getCapPlugin("LocalNotifications")) {
  if (!LN || typeof LN.createChannel !== "function") return false;
  if (!channelReadyPromise) {
    channelReadyPromise = LN.createChannel({
      id: ANDROID_NOTIF_CHANNEL_ID,
      name: "Luka Reminders & Nudges",
      description: "Friendly 2027 reminders, timetable alarms, hydration checks, streak guards & check-ins",
      importance: 4,
      visibility: 1,
      vibration: true,
      lights: true,
      lightColor: "#9333EA",
    })
      .then(() => true)
      .catch(() => {
        channelReadyPromise = null;
        return false;
      });
  }
  return channelReadyPromise;
}

/**
 * Pure schedule builder for native Android LocalNotifications (unit-testable in Node!).
 */
export function buildNativeNotificationSchedule(state, ui, now = new Date()) {
  const prefs = state?.profile?.notifications || {
    enabled: true,
    hydrationNudges: true,
    streakGuard: true,
    goalAlerts: true,
    eveningCheckin: true,
  };
  if (prefs.enabled === false) return [];

  const nowMs = now.getTime();
  const today = ui?.today || todayKey(now);
  const list = [];

  // 1. Exact future user reminders (fires via Android AlarmManager even in Doze / app closed!)
  for (const r of state?.reminders || []) {
    if (r.done || r.notified) continue;
    const baseMs = new Date(r.at).getTime();
    if (!Number.isFinite(baseMs)) continue;
    const effMs = r.snoozedUntil && r.snoozedUntil > baseMs ? r.snoozedUntil : baseMs;
    if (effMs <= nowMs + 1500) continue;

    list.push({
      id: stableNotifId(`rem:${r.id}`),
      title: "Luka Reminder Bell! 🐾",
      body: `Don't make Luka hiss — time for: ${r.text}`,
      channelId: ANDROID_NOTIF_CHANNEL_ID,
      smallIcon: "ic_stat_mina",
      iconColor: "#9333EA",
      schedule: { at: new Date(effMs), allowWhileIdle: true },
      extra: { action: "navigate", target: "Reminders", targetId: r.id, kind: "reminder" },
    });
  }

  // 2. Today's upcoming Timetable blocks (fires right at start time so you never miss a routine!)
  const doneSet = new Set(state?.days?.[today]?.routineDoneIds || []);
  let routineCount = 0;
  for (const item of state?.routine || []) {
    if (routineCount >= 12) break;
    if (!item?.task || doneSet.has(item.id)) continue;
    const startMs = parseRoutineStartTimeMs(item.time, now);
    if (!startMs || startMs <= nowMs + 5000) continue;
    routineCount += 1;
    list.push({
      id: stableNotifId(`routine:${today}:${item.id}`),
      title: `Timetable: ${item.time || "Now"} ⏰`,
      body: `Luka says it's time for "${item.task}" — let's crush it! 🐾`,
      channelId: ANDROID_NOTIF_CHANNEL_ID,
      smallIcon: "ic_stat_mina",
      iconColor: "#9333EA",
      schedule: { at: new Date(startMs), allowWhileIdle: true },
      extra: { action: "navigate", target: "Home", kind: "routine" },
    });
  }

  // 3. Upcoming Goal Deadlines (due today or tomorrow)
  if (prefs.goalAlerts !== false) {
    let goalCount = 0;
    for (const g of state?.goals || []) {
      if (goalCount >= 4 || g.completed || !g.deadline) continue;
      const dLeft = diffDays(today, g.deadline);
      if (dLeft < 0 || dLeft > 1) continue;
      const targetAt = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + dLeft,
        dLeft === 0 ? Math.max(now.getHours() + 1, 10) : 9,
        0,
        0,
        0
      );
      if (targetAt.getTime() <= nowMs + 60000) continue;
      goalCount += 1;
      list.push({
        id: stableNotifId(`goal:${g.id}:${g.deadline}`),
        title: dLeft === 0 ? "Goal Due Today! 🎯" : "Goal Due Tomorrow! 🎯",
        body: `"${g.title}" is at ${g.progress}% — Luka believes in you!`,
        channelId: ANDROID_NOTIF_CHANNEL_ID,
        smallIcon: "ic_stat_mina",
        iconColor: "#9333EA",
        schedule: { at: targetAt, allowWhileIdle: true },
        extra: { action: "navigate", target: "Goals", kind: "goal" },
      });
    }
  }

  // 4. Recurring daily friendly Luka nudges (works natively even when app is never opened that day!)
  if (prefs.hydrationNudges !== false) {
    list.push({
      id: 2027001,
      title: "Hydration Check 💧",
      body: "Luka says take a sip of water right now — glowing skin & big brain energy!",
      channelId: ANDROID_NOTIF_CHANNEL_ID,
      smallIcon: "ic_stat_mina",
      iconColor: "#9333EA",
      schedule: { on: { hour: 14, minute: 30 }, repeats: true, allowWhileIdle: true },
      extra: { action: "navigate", target: "Home", kind: "water" },
    });
  }

  if (prefs.streakGuard !== false && (state?.habits?.length || 0) > 0) {
    list.push({
      id: 2027002,
      title: "Protect Your Streaks! 🔥",
      body: "Check off your daily habits before midnight — Luka believes in you!",
      channelId: ANDROID_NOTIF_CHANNEL_ID,
      smallIcon: "ic_stat_mina",
      iconColor: "#9333EA",
      schedule: { on: { hour: 18, minute: 30 }, repeats: true, allowWhileIdle: true },
      extra: { action: "navigate", target: "Habits", kind: "streak" },
    });
  }

  if (prefs.eveningCheckin !== false) {
    list.push({
      id: 2027003,
      title: "Moonlight Check-in 🌙",
      body: "How was your heart today? Tap to log your mood or a 2-line journal note!",
      channelId: ANDROID_NOTIF_CHANNEL_ID,
      smallIcon: "ic_stat_mina",
      iconColor: "#9333EA",
      schedule: { on: { hour: 19, minute: 45 }, repeats: true, allowWhileIdle: true },
      extra: { action: "navigate", target: "Mood", kind: "checkin" },
    });
  }

  return list;
}

export async function getNativeNotificationPermission(win = typeof window !== "undefined" ? window : null) {
  const LN = getCapPlugin("LocalNotifications", win);
  if (!LN) return "unsupported";
  try {
    const res = await LN.checkPermissions();
    return res?.display || "prompt";
  } catch {
    return "unsupported";
  }
}

export async function requestNativeNotificationPermission(win = typeof window !== "undefined" ? window : null) {
  const LN = getCapPlugin("LocalNotifications", win);
  if (!LN) return "unsupported";
  try {
    await ensureNativeNotificationChannel(LN);
    const res = await LN.requestPermissions();
    return res?.display || "denied";
  } catch {
    return "denied";
  }
}

export async function getNativeExactAlarmStatus(win = typeof window !== "undefined" ? window : null) {
  const LN = getCapPlugin("LocalNotifications", win);
  if (!LN || typeof LN.checkExactNotificationSetting !== "function") return "granted";
  try {
    const res = await LN.checkExactNotificationSetting();
    return res?.exact_alarm || "granted";
  } catch {
    return "granted";
  }
}

export async function openNativeExactAlarmSettings(win = typeof window !== "undefined" ? window : null) {
  const LN = getCapPlugin("LocalNotifications", win);
  if (!LN || typeof LN.changeExactNotificationSetting !== "function") return "unsupported";
  try {
    const res = await LN.changeExactNotificationSetting();
    return res?.exact_alarm || "prompt";
  } catch {
    return "error";
  }
}

export async function getNativePendingNotificationCount(win = typeof window !== "undefined" ? window : null) {
  const LN = getCapPlugin("LocalNotifications", win);
  if (!LN || typeof LN.getPending !== "function") return 0;
  try {
    const res = await LN.getPending();
    return Array.isArray(res?.notifications) ? res.notifications.length : 0;
  } catch {
    return 0;
  }
}

export async function getNativeLocationPermission() {
  const Geo = getCapPlugin("Geolocation");
  if (!Geo) return "unsupported";
  try {
    const res = await Geo.checkPermissions();
    if (res?.location === "granted" || res?.coarseLocation === "granted") return "granted";
    if (res?.location === "denied" && res?.coarseLocation === "denied") return "denied";
    return "prompt";
  } catch {
    return "unsupported";
  }
}

export async function requestNativeLocationPermission() {
  const Geo = getCapPlugin("Geolocation");
  if (!Geo) return "unsupported";
  try {
    const res = await Geo.requestPermissions({ permissions: ["location", "coarseLocation"] });
    if (res?.location === "granted" || res?.coarseLocation === "granted") return "granted";
    return "denied";
  } catch {
    return "denied";
  }
}

export async function getNativeCurrentCoordinates() {
  const Geo = getCapPlugin("Geolocation");
  if (!Geo) return null;
  let perm = await getNativeLocationPermission();
  if (perm !== "granted") {
    perm = await requestNativeLocationPermission();
  }
  if (perm !== "granted") {
    const err = new Error("Location permission denied");
    err.code = 1;
    throw err;
  }
  const pos = await Geo.getCurrentPosition({
    enableHighAccuracy: false,
    timeout: 10000,
    maximumAge: 600000,
  });
  if (!pos?.coords) throw new Error("No GPS coordinates returned");
  return {
    lat: pos.coords.latitude,
    lon: pos.coords.longitude,
    source: "android-gps",
  };
}

/**
 * Serialized reconciliation of native Android background alarms.
 * - Guarantees NotificationChannel exists first.
 * - NEVER cancels active test alarms (`ANDROID_TEST_NOTIF_ID`) or immediate live alerts (`>= ANDROID_IMMEDIATE_BASE_ID`)!
 * - Serializes via `syncChain` so rapid state changes NEVER race cancel() against schedule()!
 */
export function syncNativeAndroidNotifications(state, ui, win = typeof window !== "undefined" ? window : null) {
  if (!isNativeAndroidApk(win)) return Promise.resolve(false);
  const LN = getCapPlugin("LocalNotifications", win);
  if (!LN) return Promise.resolve(false);

  syncChain = syncChain
    .catch(() => false)
    .then(async () => {
      try {
        await ensureNativeNotificationChannel(LN);
        const perm = await LN.checkPermissions();
        if (perm?.display !== "granted") return false;

        const pending = await LN.getPending();
        const toCancel = (pending?.notifications || [])
          .filter((n) => n.id !== ANDROID_TEST_NOTIF_ID && n.id < ANDROID_IMMEDIATE_BASE_ID)
          .map((n) => ({ id: n.id }));

        if (toCancel.length > 0) {
          await LN.cancel({ notifications: toCancel });
        }
        const items = buildNativeNotificationSchedule(state, ui, new Date());
        if (items.length > 0) {
          await LN.schedule({ notifications: items });
        }
        return true;
      } catch {
        return false;
      }
    });

  return syncChain;
}

/**
 * Immediately displays an Android system shade notification (for "Test now", live due reminders & nudges!).
 */
export async function fireNativeImmediateNotification(
  title,
  body,
  meta = {},
  win = typeof window !== "undefined" ? window : null
) {
  if (!isNativeAndroidApk(win)) return false;
  const LN = getCapPlugin("LocalNotifications", win);
  if (!LN) return false;
  try {
    await ensureNativeNotificationChannel(LN);
    let perm = await LN.checkPermissions();
    if (perm?.display !== "granted") return false;

    immediateSeq = (immediateSeq + 1) % 50000;
    const id = ANDROID_IMMEDIATE_BASE_ID + immediateSeq;
    await LN.schedule({
      notifications: [
        {
          id,
          title: String(title || "MY 2027 • Luka 🐾"),
          body: String(body || "Luka has a gentle reminder for you!"),
          channelId: ANDROID_NOTIF_CHANNEL_ID,
          smallIcon: "ic_stat_mina",
          iconColor: "#9333EA",
          schedule: { at: new Date(Date.now() + 250), allowWhileIdle: true },
          extra: {
            action: meta.actionType || "navigate",
            target: meta.target || "Home",
            targetId: meta.targetId || "",
            kind: meta.kind || "info",
          },
        },
      ],
    });
    return true;
  } catch {
    return false;
  }
}

export async function scheduleNativeTestNotification(
  delayMs = 5000,
  win = typeof window !== "undefined" ? window : null
) {
  const LN = getCapPlugin("LocalNotifications", win);
  if (!LN) return { ok: false, reason: "unsupported" };
  try {
    await ensureNativeNotificationChannel(LN);
    let perm = await LN.checkPermissions();
    if (perm?.display !== "granted") {
      perm = await LN.requestPermissions();
    }
    if (perm?.display !== "granted") return { ok: false, reason: "denied" };

    const safeDelay = Math.max(1500, Number(delayMs) || 5000);
    await LN.schedule({
      notifications: [
        {
          id: ANDROID_TEST_NOTIF_ID,
          title: "Luka Android Background Alarm! 🐾",
          body: "Purrfect! Native Android background alarms work even when MY 2027 is closed!",
          channelId: ANDROID_NOTIF_CHANNEL_ID,
          smallIcon: "ic_stat_mina",
          iconColor: "#9333EA",
          schedule: { at: new Date(Date.now() + safeDelay), allowWhileIdle: true },
          extra: { action: "navigate", target: "Home", kind: "test" },
        },
      ],
    });
    const exactAlarm = await getNativeExactAlarmStatus(win);
    return { ok: true, via: "android-native-alarm", exactAlarm };
  } catch (err) {
    return { ok: false, reason: err?.message || "schedule-failed" };
  }
}

/**
 * Initializes native Android StatusBar, Notification Channel, Notification Click listener,
 * Foreground Alarm Re-sync, and Android Hardware Back Button support.
 */
export async function initNativeAndroidShell({ store, timePicker, onNotificationAction }) {
  if (!isNativeAndroidApk()) return false;

  // 1. Style Android native status bar in obsidian-purple
  const StatusBar = getCapPlugin("StatusBar");
  if (StatusBar) {
    try {
      await StatusBar.setBackgroundColor({ color: "#0b0616" });
      await StatusBar.setStyle({ style: "DARK" });
    } catch {
      // Ignore on unsupported Android versions
    }
  }

  // 2. Create high-priority Luka Notification Channel & listen for taps
  const LN = getCapPlugin("LocalNotifications");
  if (LN) {
    try {
      await ensureNativeNotificationChannel(LN);
      await LN.addListener("localNotificationActionPerformed", (evt) => {
        const extra = evt?.notification?.extra;
        if (extra && typeof onNotificationAction === "function") {
          onNotificationAction(extra);
        }
      });
    } catch {
      // Ignore channel creation fallback
    }
  }

  // 3. Native Android Hardware Back Button + Foreground Resume Sync
  const CapApp = getCapPlugin("App");
  if (CapApp) {
    try {
      await CapApp.addListener("appStateChange", ({ isActive }) => {
        if (isActive && store) {
          syncNativeAndroidNotifications(store.state, store.ui);
        }
      });
      await CapApp.addListener("backButton", ({ canGoBack }) => {
        if (timePicker?.isOpen?.()) {
          timePicker.close();
          return;
        }
        if (store.ui.confirmModal) {
          store.resolveConfirm(false);
          return;
        }
        if (store.ui.moreMenuOpen) {
          store.toggleMoreMenu(false);
          return;
        }
        if (store.ui.mobileDrawerOpen) {
          store.toggleMobileDrawer(false);
          return;
        }
        if (store.ui.navHistory.length > 0 || store.ui.page !== "Home") {
          store.goBack();
          return;
        }
        if (!canGoBack) {
          CapApp.minimizeApp?.().catch?.(() => CapApp.exitApp?.());
        }
      });
    } catch {
      // Ignore if App plugin unavailable
    }
  }

  return true;
}
