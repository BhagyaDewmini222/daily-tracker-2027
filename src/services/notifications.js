/**
 * Full Customized Friendly & Funny Live Notifications Service.
 * - Combines scheduled Reminders + proactive missing-item nudges (hydration, streaks at risk,
 *   approaching goal deadlines, evening mood/journal check-in) via `evaluateLiveNotifications`.
 * - Fires OS Browser Notifications (with Mina's Black Cat PNG icon) when granted + rich in-app
 *   actionable live notice banners + optional synthesized crystalline cat-bell chime (Web Audio API).
 * - Deduplicates per-day/per-slot so notifications are genuinely helpful and never spammy.
 */

import { getDueReminders } from "../domain/algorithms.js";
import { evaluateLiveNotifications } from "../domain/minaBrain.js";
import { msUntilNextMidnight } from "../utils/date.js";

export function notificationsSupported() {
  return typeof window !== "undefined" && "Notification" in window;
}

export function getNotificationPermission() {
  if (!notificationsSupported()) return "unsupported";
  return Notification.permission;
}

export async function requestNotificationPermission() {
  if (!notificationsSupported()) return "unsupported";
  return Notification.requestPermission();
}

export function fireBrowserNotification(title, body) {
  if (!notificationsSupported() || Notification.permission !== "granted") return false;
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
 * Plays a soft, pleasant synthesized crystalline cat-bell chime using Web Audio API.
 */
export function playCatBellChime() {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [880, 1174.66]; // gentle A5 -> D6 bell interval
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
}) {
  let tickCount = 0;
  const sentSmartKeys = new Set();

  const checkDue = () => {
    const store = getStore();
    if (!store) return;
    const due = getDueReminders(store.state.reminders, Date.now());
    if (due.length > 0) {
      for (const rem of due) {
        fireBrowserNotification("Mina Reminder Bell! 🐾", `Don't make me hiss — time for: ${rem.text}`);
      }
      if (store.state.profile?.notifications?.sound !== false) {
        playCatBellChime();
      }
      onDueReminders(due);
    }
  };

  const checkSmartNudges = () => {
    const store = getStore();
    if (!store) return;
    const notices = evaluateLiveNotifications(store.state, store.ui, new Date(), sentSmartKeys)
      .filter((n) => n.kind !== "reminder"); // reminders handled cleanly in checkDue
    if (notices.length > 0) {
      for (const n of notices) {
        sentSmartKeys.add(n.key);
        fireBrowserNotification(n.title, n.body);
      }
      if (store.state.profile?.notifications?.sound !== false) {
        playCatBellChime();
      }
      onLiveNotices?.(notices);
    }
  };

  onClockTick(new Date());
  checkDue();

  // Gentle initial check for missing items 3.5s after boot
  const bootNudgeTimer = setTimeout(checkSmartNudges, 3500);

  const intervalId = setInterval(() => {
    onClockTick(new Date());
    tickCount += 1;
    if (tickCount % 5 === 0) checkDue();
    if (tickCount % 30 === 0) checkSmartNudges();
  }, 1000);

  const onVisibility = () => {
    if (typeof document !== "undefined" && document.visibilityState === "visible") {
      onClockTick(new Date());
      checkDue();
      checkSmartNudges();
    }
  };
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", onVisibility);
  }

  let midnightTimer = null;
  const scheduleMidnight = () => {
    midnightTimer = setTimeout(() => {
      sentSmartKeys.clear();
      onMidnight();
      scheduleMidnight();
    }, msUntilNextMidnight());
  };
  scheduleMidnight();

  return () => {
    clearTimeout(bootNudgeTimer);
    clearInterval(intervalId);
    if (midnightTimer) clearTimeout(midnightTimer);
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", onVisibility);
    }
  };
}
