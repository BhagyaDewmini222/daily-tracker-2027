/**
 * Settings, Profile, Optional Cloud Sync & Backup View — Unified Dark Evil-Purple Design System
 */

import { MAX_BACKUP_BYTES } from "../domain/schema.js";
import {
  fireBrowserNotification,
  getBackgroundNotificationCapabilities,
  getNotificationPermission,
  playCatBellChime,
  requestNotificationPermission,
  scheduleBackgroundTestNotification,
  syncScheduleToServiceWorker,
} from "../services/notifications.js";
import { esc } from "../utils/format.js";
import { icon } from "./icons.js";

export function renderProfileView(container, store) {
  const { state, ui } = store;
  const user = ui.cloudUser;

  container.innerHTML = `
    <div class="stack">
      <div class="page-header">
        <div>
          <h1 class="page-title">Settings</h1>
          <p class="small muted" style="margin:0">Personalize your sanctuary, optional cloud sync, and encrypted JSON backups.</p>
        </div>
        <span class="pill small">${icon("Lock", 13)} ${esc(ui.syncMessage)}</span>
      </div>

      <div class="bento-grid">
        <article class="card span-6">
          <div class="card-head">
            <div class="card-head-left">
              <span class="card-icon-badge">${icon("Profile", 17)}</span>
              <div>
                <h2 class="card-title">Personal Profile</h2>
                <p class="card-sub">Name, target year, and daily water goal</p>
              </div>
            </div>
          </div>

          <form id="profileForm" class="stack-sm">
            <div>
              <label class="xs muted" for="displayNameInput">Display name</label>
              <input id="displayNameInput" class="field" style="margin-top:4px" value="${esc(
                state.profile.name || ""
              )}" placeholder="Your name" maxlength="80">
            </div>

            <div class="bento-grid">
              <div class="span-6">
                <label class="xs muted" for="targetYearInput">Target year</label>
                <input id="targetYearInput" class="field" style="margin-top:4px" type="number" min="2020" max="2100" value="${
                  state.profile.targetYear || 2027
                }">
              </div>
              <div class="span-6">
                <label class="xs muted" for="waterGoalInput">Daily water goal (glasses)</label>
                <input id="waterGoalInput" class="field" style="margin-top:4px" type="number" min="1" max="16" value="${
                  state.profile.waterGoal || 8
                }">
              </div>
            </div>

            <div>
              <label class="xs muted" for="mobileDensitySelect">Mobile view zoom / density</label>
              <select id="mobileDensitySelect" class="field" style="margin-top:4px">
                <option value="compact" ${(state.profile.mobileDensity || "compact") === "compact" ? "selected" : ""}>Compact · Zoomed-out overview (Recommended)</option>
                <option value="cozy" ${state.profile.mobileDensity === "cozy" ? "selected" : ""}>Cozy · Balanced</option>
                <option value="large" ${state.profile.mobileDensity === "large" ? "selected" : ""}>Large · Bigger text</option>
              </select>
            </div>

            <label class="task-row" style="cursor:pointer">
              <input id="ambientMotionInput" type="checkbox" ${
                state.profile.ambientMotion !== false ? "checked" : ""
              }>
              <div style="flex:1">
                <div class="small" style="font-weight:600">Witch forest ambient motion</div>
                <div class="xs muted">Animated mist, swaying pines, and glowing fireflies (auto-pauses on reduced motion)</div>
              </div>
            </label>

            <div>
              <button type="submit" class="btn primary">${icon("Check", 15)} Save profile</button>
            </div>
          </form>
        </article>

        <article class="card span-6">
          <div class="card-head">
            <div class="card-head-left">
              <span class="card-icon-badge">${icon("Reminders", 17)}</span>
              <div>
                <h2 class="card-title">Mina Live Notifications</h2>
                <p class="card-sub">Friendly &amp; funny alerts when you miss hydration, streaks, goals, or check-ins</p>
              </div>
            </div>
          </div>

          <div class="stack-sm">
            ${[
              ["enabled", "Enable Mina smart live nudges"],
              ["sound", "Play soft crystalline cat-bell chime"],
              ["hydrationNudges", "Funny hydration checks when water lags"],
              ["streakGuard", "Evening habit streak guard (after 6 PM)"],
              ["goalAlerts", "Goal deadline approaching alerts"],
              ["eveningCheckin", "Moonlight mood & journal check-in (after 7 PM)"],
            ]
              .map(
                ([k, label]) => `
                <label class="task-row" style="cursor:pointer;padding:8px 11px">
                  <input type="checkbox" data-notif-pref="${k}" ${
                  state.profile.notifications?.[k] !== false ? "checked" : ""
                }>
                  <span class="small">${esc(label)}</span>
                </label>`
              )
              .join("")}
          </div>

          <div class="inner-tile" style="margin-top:10px;padding:10px 12px">
            <div class="xs text-accent" style="font-weight:700">Background Device Notification Engine</div>
            <div id="bgNotifStatusText" class="xs muted" style="margin-top:3px;line-height:1.45">
              Checking Service Worker &amp; device alert bridge…
            </div>
          </div>

          <div class="actions" style="margin-top:10px">
            <button type="button" class="btn small primary" id="reqOsNotifBtn">
              ${getNotificationPermission() === "granted" ? "✓ Device Alerts On" : "Enable Device Alerts"}
            </button>
            <button type="button" class="btn small" id="testMinaNotifBtn">Test now</button>
            <button type="button" class="btn small" id="testBgNotifBtn" title="Fires a real OS notification in 5s — minimize the app to test!">
              Test in 5s (Background)
            </button>
          </div>
        </article>

        <article class="card span-6">
          <div class="card-head">
            <div class="card-head-left">
              <span class="card-icon-badge">${icon("Cloud", 17)}</span>
              <div>
                <h2 class="card-title">Optional Cloud Sync</h2>
                <p class="card-sub">Always saves locally first; sign in only for multi-device sync</p>
              </div>
            </div>
          </div>

          ${
            user
              ? `
              <div class="inner-tile" style="margin-bottom:12px">
                <div class="small">Connected as: <strong>${esc(user.email || "Anonymous browser session")}</strong></div>
                <div class="xs muted" style="margin-top:4px;overflow-wrap:break-word">UID: ${esc(user.uid)}</div>
              </div>
              <div class="actions">
                <button type="button" class="btn primary" id="syncNowBtn">Sync now</button>
                <button type="button" class="btn" id="signOutBtn">Sign out (keep local data)</button>
              </div>`
              : `
              <form id="cloudAuthForm" class="stack-sm">
                <input id="cloudEmail" class="field" type="email" placeholder="Email address" autocomplete="email">
                <input id="cloudPassword" class="field" type="password" placeholder="Password (min 6 characters)" autocomplete="current-password">
                <div id="cloudAuthMsg" class="xs text-danger" style="min-height:16px"></div>
                <div class="actions">
                  <button type="button" class="btn primary" id="cloudSignInBtn">Sign in</button>
                  <button type="button" class="btn" id="cloudSignUpBtn">Create account</button>
                  <button type="button" class="btn ghost" id="cloudAnonBtn">Anonymous sync</button>
                </div>
              </form>`
          }
        </article>

        <article class="card span-12">
          <div class="row wrap">
            <div class="card-head-left">
              <span class="card-icon-badge">${icon("Download", 18)}</span>
              <div>
                <h2 class="card-title">Install as Device App (PWA)</h2>
                <p class="card-sub">
                  ${
                    ui.pwa?.installed
                      ? "MY 2027 is installed and running in standalone app mode with full offline caching."
                      : "Install directly from your browser to Android, iPhone, Windows, macOS, or Linux — works offline with its own Black Cat app icon."
                  }
                </p>
              </div>
            </div>
            ${
              ui.pwa?.installed
                ? `<span class="badge badge-ok">${icon("Check", 13)} Installed ✓</span>`
                : `<button type="button" class="btn primary pill-btn" data-install-app>${icon("Download", 15)} Install App</button>`
            }
          </div>
        </article>

        <article class="card span-6">
          <h2 class="card-title" style="margin-bottom:6px">Data Backup & Restore</h2>
          <p class="small muted">
            Export a full JSON snapshot anytime. Imports are schema-validated (max 5 MB), automatically migrate legacy MY 2027 files, and keep a rollback snapshot.
          </p>
          <div class="actions">
            <button type="button" class="btn primary" id="exportBackupBtn">Export backup (JSON)</button>
            <label class="btn" style="cursor:pointer">
              Import backup
              <input id="importBackupInput" type="file" accept="application/json" hidden>
            </label>
            ${
              ui.hasPreImportBackup
                ? `<button type="button" class="btn" id="restorePreImportBtn">Undo last import</button>`
                : ""
            }
          </div>
        </article>

        <article class="card span-6">
          <h2 class="card-title text-danger" style="margin-bottom:6px">Danger Zone</h2>
          <p class="small muted">
            Clear all local workspace data from this browser. Export a JSON backup first if you want to keep your history.
          </p>
          <button type="button" class="btn danger" id="clearAllBtn">${icon("Trash", 15)} Reset all local data</button>
        </article>
      </div>
    </div>
  `;

  container.querySelector("#profileForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    store.updateProfile({
      name: container.querySelector("#displayNameInput")?.value || "",
      targetYear: container.querySelector("#targetYearInput")?.value || 2027,
      waterGoal: container.querySelector("#waterGoalInput")?.value || 8,
      ambientMotion: Boolean(container.querySelector("#ambientMotionInput")?.checked),
      mobileDensity: container.querySelector("#mobileDensitySelect")?.value || "compact",
    });
  });

  container.querySelectorAll("[data-notif-pref]").forEach((cb) => {
    cb.addEventListener("change", () => {
      store.updateNotificationPrefs({ [cb.dataset.notifPref]: Boolean(cb.checked) });
    });
  });

  // Populate live Background Device Notification status asynchronously
  getBackgroundNotificationCapabilities().then((cap) => {
    const el = container.querySelector("#bgNotifStatusText");
    if (!el) return;
    if (!cap.supported) {
      el.textContent = "This browser doesn't support OS notifications — in-app Mina alerts remain active.";
    } else if (cap.permission !== "granted") {
      el.textContent =
        "Tap 'Enable Device Alerts' to connect MY 2027 to your phone/PC notification center (install to Home Screen first on iPhone/iPad).";
    } else {
      const bgMode = cap.periodicSyncActive
        ? "Periodic Background Sync active ✓"
        : cap.swReady
          ? "Service Worker device bridge active ✓"
          : "Browser alerts active ✓";
      el.textContent = `${bgMode} · Tap 'Test in 5s (Background)' and minimize the app to verify live device delivery!`;
    }
  });

  container.querySelector("#testMinaNotifBtn")?.addEventListener("click", async () => {
    if (store.state.profile.notifications?.sound !== false) playCatBellChime();
    await fireBrowserNotification(
      "Mina Live Test! 🐾",
      "Meow! Your device notifications are purring smoothly!",
      { kind: "test", actionType: "open", target: "Home" }
    );
    store.pushLiveNotices([
      {
        key: `test:${Date.now()}`,
        kind: "test",
        title: "Mina Live Test Bell! 🐾",
        body: "Purrfect! I'll gently poke you with funny reminders whenever you're missing water, streaks, or goals!",
        actionLabel: "Got it",
        actionType: "dismiss",
      },
    ]);
  });

  container.querySelector("#testBgNotifBtn")?.addEventListener("click", async () => {
    const res = await scheduleBackgroundTestNotification(5000);
    if (res.ok) {
      store.notifyToast("Background device alert scheduled for 5s! Minimize or switch apps now 🐾");
    } else {
      store.notifyToast(`Cannot send device alert (${res.reason}). Enable notifications in browser settings.`, {
        tone: "error",
      });
    }
  });

  container.querySelector("#reqOsNotifBtn")?.addEventListener("click", async () => {
    const res = await requestNotificationPermission();
    if (res === "granted") {
      await syncScheduleToServiceWorker(store.state, store.ui);
      store.notifyToast("Device & background notifications enabled! 🐾✓");
    } else {
      store.notifyToast(`Device notifications: ${res}`);
    }
    store.emit();
  });

  const setAuthMsg = (msg) => {
    const el = container.querySelector("#cloudAuthMsg");
    if (el) el.textContent = msg;
  };

  const getCreds = () => {
    const email = (container.querySelector("#cloudEmail")?.value || "").trim();
    const password = container.querySelector("#cloudPassword")?.value || "";
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setAuthMsg("Please enter a valid email address.");
      return null;
    }
    if (password.length < 6) {
      setAuthMsg("Password must be at least 6 characters.");
      return null;
    }
    return { email, password };
  };

  container.querySelector("#cloudSignInBtn")?.addEventListener("click", async () => {
    const c = getCreds();
    if (!c) return;
    setAuthMsg("Signing in…");
    const res = await store.sync.signInEmail(c.email, c.password);
    if (!res.ok) setAuthMsg(res.error);
    else store.notifyToast("Signed in to cloud sync ✓");
  });

  container.querySelector("#cloudSignUpBtn")?.addEventListener("click", async () => {
    const c = getCreds();
    if (!c) return;
    setAuthMsg("Creating account…");
    const res = await store.sync.signUpEmail(c.email, c.password);
    if (!res.ok) setAuthMsg(res.error);
    else store.notifyToast("Account created & cloud sync enabled ✓");
  });

  container.querySelector("#cloudAnonBtn")?.addEventListener("click", async () => {
    setAuthMsg("Connecting anonymous cloud backup…");
    const res = await store.sync.signInAnonymous();
    if (!res.ok) setAuthMsg(res.error);
    else store.notifyToast("Anonymous cloud sync enabled ✓");
  });

  container.querySelector("#syncNowBtn")?.addEventListener("click", async () => {
    const res = await store.sync.pushNow(store.state);
    store.notifyToast(res.ok ? "Synced to cloud ✓" : res.error, { tone: res.ok ? "info" : "error" });
  });

  container.querySelector("#signOutBtn")?.addEventListener("click", async () => {
    const res = await store.sync.signOut();
    store.notifyToast(res.ok ? "Signed out — local data kept" : res.error);
  });

  container.querySelector("#exportBackupBtn")?.addEventListener("click", () => {
    const json = store.exportBackupJSON();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `my-2027-backup-${store.ui.today}.json`;
    a.click();
    URL.revokeObjectURL(url);
    store.notifyToast("Backup exported ✓");
  });

  container.querySelector("#importBackupInput")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > MAX_BACKUP_BYTES) {
        store.notifyToast("Backup file exceeds the 5 MB limit.", { tone: "error" });
        return;
      }
      const text = await file.text();
      const res = store.importBackupJSON(text);
      if (!res.ok) store.notifyToast(res.error, { tone: "error" });
    } catch {
      store.notifyToast("Could not read selected file.", { tone: "error" });
    } finally {
      e.target.value = "";
    }
  });

  container.querySelector("#restorePreImportBtn")?.addEventListener("click", () => {
    store.requestConfirm({
      title: "Restore previous data?",
      message: "This will roll back to your data from right before the last backup import.",
      confirmLabel: "Restore",
      onConfirm: () => store.restorePreImportBackup(),
    });
  });

  container.querySelector("#clearAllBtn")?.addEventListener("click", () => {
    store.requestConfirm({
      title: "Reset all local data?",
      message: "All tasks, habits, goals, journal entries, moods, money logs, and reminders in this browser will be cleared.",
      confirmLabel: "Reset everything",
      danger: true,
      onConfirm: () => store.clearAllWorkspaceData(),
    });
  });
}
