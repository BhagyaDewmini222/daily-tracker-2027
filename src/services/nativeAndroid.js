/**
 * Native Android APK Bridge (Capacitor 6 — Zero-Build Native ES Module Safe).
 * - Automatically activates ONLY when running inside the standalone MY 2027 Android APK
 *   (`window.Capacitor?.isNativePlatform?.() === true`). Zero overhead on regular web browsers!
 * - Drives native Android `AlarmManager` Local Notifications (fires even when app is swiped closed!),
 *   obsidian-purple native Status Bar styling, and Android Hardware Back Button navigation.
 */

export const ANDROID_NOTIF_CHANNEL_ID = "my2027_mina_alerts";

export function isNativeAndroidApk(win = typeof window !== "undefined" ? window : null) {
  return Boolean(win?.Capacitor?.isNativePlatform?.());
}

function getCapPlugin(name) {
  if (typeof window === "undefined") return null;
  return window.Capacitor?.Plugins?.[name] || null;
}

/**
 * Deterministic positive 31-bit integer ID for Android NotificationManager.
 */
export function stableNotifId(str) {
  let h = 2166136261;
  const s = String(str || "");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (Math.abs(h) % 2000000000) + 1000;
}

/**
 * Pure schedule builder for native Android LocalNotifications (unit-testable in Node!).
 */
export function buildNativeNotificationSchedule(state, _ui, now = new Date()) {
  const prefs = state?.profile?.notifications || {
    enabled: true,
    hydrationNudges: true,
    streakGuard: true,
    eveningCheckin: true,
  };
  if (prefs.enabled === false) return [];

  const nowMs = now.getTime();
  const list = [];

  // 1. Exact future user reminders (fires via Android AlarmManager even in Doze / app closed!)
  for (const r of state?.reminders || []) {
    if (r.done || r.notified) continue;
    const baseMs = new Date(r.at).getTime();
    if (!Number.isFinite(baseMs)) continue;
    const effMs = r.snoozedUntil && r.snoozedUntil > baseMs ? r.snoozedUntil : baseMs;
    if (effMs <= nowMs + 1000) continue;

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

  // 2. Recurring daily friendly Luka nudges (works natively even when app is never opened that day!)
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

export async function getNativeNotificationPermission() {
  const LN = getCapPlugin("LocalNotifications");
  if (!LN) return "unsupported";
  try {
    const res = await LN.checkPermissions();
    return res?.display || "prompt";
  } catch {
    return "unsupported";
  }
}

export async function requestNativeNotificationPermission() {
  const LN = getCapPlugin("LocalNotifications");
  if (!LN) return "unsupported";
  try {
    const res = await LN.requestPermissions();
    return res?.display || "denied";
  } catch {
    return "denied";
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

export async function syncNativeAndroidNotifications(state, ui) {
  if (!isNativeAndroidApk()) return false;
  const LN = getCapPlugin("LocalNotifications");
  if (!LN) return false;
  try {
    const perm = await LN.checkPermissions();
    if (perm?.display !== "granted") return false;

    const pending = await LN.getPending();
    if (pending?.notifications?.length) {
      await LN.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
    }
    const items = buildNativeNotificationSchedule(state, ui, new Date());
    if (items.length > 0) {
      await LN.schedule({ notifications: items });
    }
    return true;
  } catch {
    return false;
  }
}

export async function scheduleNativeTestNotification(delayMs = 5000) {
  const LN = getCapPlugin("LocalNotifications");
  if (!LN) return { ok: false, reason: "unsupported" };
  try {
    let perm = await LN.checkPermissions();
    if (perm?.display !== "granted") {
      perm = await LN.requestPermissions();
    }
    if (perm?.display !== "granted") return { ok: false, reason: "denied" };

    await LN.schedule({
      notifications: [
        {
          id: 2027999,
          title: "Luka Android Device Alarm! 🐾",
          body: "Purrfect! Native Android background alarms work even when MY 2027 is closed!",
          channelId: ANDROID_NOTIF_CHANNEL_ID,
          smallIcon: "ic_stat_mina",
          iconColor: "#9333EA",
          schedule: { at: new Date(Date.now() + delayMs), allowWhileIdle: true },
          extra: { action: "navigate", target: "Home", kind: "test" },
        },
      ],
    });
    return { ok: true, via: "android-native-alarm" };
  } catch (err) {
    return { ok: false, reason: err?.message || "schedule-failed" };
  }
}

/**
 * Initializes native Android StatusBar, Notification Channel, Notification Click listener,
 * and Android Hardware Back Button support.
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

  // 2. Create high-priority Mina Notification Channel & listen for taps
  const LN = getCapPlugin("LocalNotifications");
  if (LN) {
    try {
      await LN.createChannel({
        id: ANDROID_NOTIF_CHANNEL_ID,
        name: "Luka Reminders & Nudges",
        description: "Friendly 2027 reminders, hydration checks, streak guards, and check-ins",
        importance: 4,
        visibility: 1,
        vibration: true,
        lights: true,
        lightColor: "#9333EA",
      });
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

  // 3. Native Android Hardware Back Button -> close overlays or goBack() smoothly
  const CapApp = getCapPlugin("App");
  if (CapApp) {
    try {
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
