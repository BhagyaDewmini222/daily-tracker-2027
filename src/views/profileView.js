/**
 * Settings, Profile, Optional Cloud Sync & Backup View — Unified Dark Evil-Purple Design System
 */

import { MAX_BACKUP_BYTES } from "../domain/schema.js";
import {
  askLukaSmart,
  clearLukaAiHistory,
  detectAiProviderFromKey,
  disconnectApkAiKey,
  getActiveAiProviderInfo,
  getSavedApkAiKey,
  getSavedApkAiProviderPref,
  isApkNvidiaAiEnabled,
  isLukaNvidiaAiReady,
  setApkNvidiaAiEnabled,
  setSavedApkAiKey,
} from "../services/lukaNvidiaAi.js";
import {
  getLastVoiceDiagnostic,
  getVoiceInputLang,
  isLukaVoiceOutputEnabled,
  setLukaVoiceOutputEnabled,
  setVoiceInputLang,
  speakLukaCatVoice,
} from "../services/lukaVoice.js";
import { isNativeAndroidApk } from "../services/nativeAndroid.js";
import {
  fireBrowserNotification,
  getBackgroundNotificationCapabilities,
  getNotificationPermission,
  openNativeExactAlarmSettings,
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
                <h2 class="card-title">Luka Live Notifications</h2>
                <p class="card-sub">Friendly &amp; funny alerts when you miss hydration, streaks, goals, or check-ins</p>
              </div>
            </div>
          </div>

          <div class="stack-sm">
            ${[
              ["enabled", "Enable Luka smart live nudges"],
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
            <button type="button" class="btn small ghost hidden" id="fixExactAlarmBtn" title="Allow Android exact alarms so reminders fire on the exact second even in sleep mode">
              ⏰ Exact Alarms
            </button>
            <button type="button" class="btn small ghost" id="openPermWizardBtn">Permissions</button>
          </div>
        </article>

        <article class="card span-6">
          <div class="card-head">
            <div class="card-head-left">
              <span class="card-icon-badge">${icon("Cloud", 17)}</span>
              <div>
                <h2 class="card-title">Cloud Login &amp; Firebase Sync</h2>
                <p class="card-sub">Local-first always · Real-time multi-device sync when signed in</p>
              </div>
            </div>
            <span class="badge ${
              ui.syncStatus === "synced"
                ? "badge-ok"
                : ui.syncStatus === "error" || ui.syncStatus === "offline"
                  ? "badge-warn"
                  : ""
            }">${esc(ui.syncMessage)}</span>
          </div>

          ${
            user
              ? `
              <div class="inner-tile" style="margin-bottom:12px">
                <div class="row wrap" style="gap:6px">
                  <div class="small">
                    <strong>${esc(user.email || "Guest Cloud Session")}</strong>
                    ${user.isAnonymous ? `<span class="badge" style="margin-inline-start:6px">Guest</span>` : `<span class="badge badge-ok" style="margin-inline-start:6px">Verified</span>`}
                  </div>
                  ${
                    ui.lastSyncedAt
                      ? `<span class="xs muted tabular">Synced ${new Date(ui.lastSyncedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>`
                      : ""
                  }
                </div>
                <div class="xs muted" style="margin-top:4px;overflow-wrap:break-word">UID: ${esc(user.uid)}</div>
              </div>

              ${
                user.isAnonymous
                  ? `
                  <form id="upgradeGuestForm" class="inner-tile stack-sm" style="margin-bottom:12px">
                    <div class="xs text-accent" style="font-weight:700">Upgrade Guest to Permanent Email Account</div>
                    <input id="upgradeEmail" class="field" type="email" placeholder="Your email address" autocomplete="email">
                    <input id="upgradePassword" class="field" type="password" placeholder="Create password (min 6 chars)" autocomplete="new-password">
                    <div id="upgradeMsg" class="xs text-danger" style="min-height:14px"></div>
                    <button type="submit" class="btn small primary">Link Email &amp; Keep All Data</button>
                  </form>`
                  : ""
              }

              <div class="actions">
                <button type="button" class="btn small primary" id="syncNowBtn">Push Sync Now</button>
                <button type="button" class="btn small" id="pullCloudBtn">Pull Latest</button>
                <button type="button" class="btn small" id="testConnBtn">Test Connection</button>
                <button type="button" class="btn small ghost" id="signOutBtn">Sign out</button>
              </div>`
              : `
              <form id="cloudAuthForm" class="stack-sm">
                <input id="cloudEmail" class="field" type="email" placeholder="Email address" autocomplete="email" required>
                <div class="actions" style="gap:6px">
                  <input id="cloudPassword" class="field" style="flex:1" type="password" placeholder="Password (min 6 characters)" autocomplete="current-password">
                  <button type="button" class="btn small ghost" id="togglePwdVisBtn" aria-label="Show password">Show</button>
                </div>
                <div id="cloudAuthMsg" class="xs text-danger" style="min-height:16px"></div>
                <div class="actions">
                  <button type="submit" class="btn primary" id="cloudSignInBtn">Sign in</button>
                  <button type="button" class="btn" id="cloudSignUpBtn">Create account</button>
                  <button type="button" class="btn ghost" id="cloudGoogleBtn">Google</button>
                </div>
                <div class="actions" style="justify-content:space-between;margin-top:2px">
                  <button type="button" class="link-btn xs" id="cloudForgotBtn">Forgot password?</button>
                  <button type="button" class="link-btn xs" id="cloudAnonBtn">Guest cloud sync</button>
                  <button type="button" class="link-btn xs" id="testConnBtn">Test Firebase</button>
                </div>
              </form>`
          }

          ${
            ui.cloudDiagnostic
              ? `
              <div class="inner-tile" style="margin-top:12px;padding:10px 12px">
                <div class="xs ${ui.cloudDiagnostic.ok ? "text-ok" : "text-warn"}" style="font-weight:700">
                  ${esc(ui.cloudDiagnostic.summary)}
                </div>
                <div class="stack-sm" style="margin-top:6px;gap:4px">
                  ${(ui.cloudDiagnostic.checks || [])
                    .map(
                      (c) =>
                        `<div class="xs muted">${c.ok ? "✓" : "⚠"} <strong>${esc(c.label)}:</strong> ${esc(c.detail)}</div>`
                    )
                    .join("")}
                </div>
              </div>`
              : ""
          }
        </article>

        ${
          isNativeAndroidApk()
            ? (() => {
                const activeAi = getActiveAiProviderInfo();
                const providerPref = getSavedApkAiProviderPref();
                return `
        <article class="card span-12">
          <div class="card-head">
            <div class="card-head-left">
              <span class="card-icon-badge">${icon("Sparkle", 17)}</span>
              <div>
                <h2 class="card-title">Luka Universal AI Brain (Android App Only)</h2>
                <p class="card-sub">Connect 1 API key at a time (Google Gemini, OpenAI, DeepSeek, Claude, Grok, or NVIDIA) · Auto-selects best model · English &amp; සිංහල</p>
              </div>
            </div>
            <span class="badge ${isLukaNvidiaAiReady() ? "badge-ok" : ""}">
              ${
                isLukaNvidiaAiReady() && activeAi
                  ? `${esc(activeAi.shortBadge)} Active ✓`
                  : "Local Brain Mode"
              }
            </span>
          </div>

          <div class="stack-sm">
            <div class="inner-tile" style="padding:10px 12px">
              <div class="row wrap" style="gap:6px">
                <div class="xs">
                  <strong class="text-accent">${
                    activeAi ? `Connected: ${esc(activeAi.name)}` : "No API Key Connected"
                  }</strong>
                  ${
                    activeAi
                      ? `<span class="muted"> · Auto model: <strong>${esc(activeAi.primaryModel)}</strong> (${esc(activeAi.maskedKey)}${
                          activeAi.isBuiltIn ? " · built-in" : ""
                        })</span>`
                      : `<span class="muted"> · Paste any single API key below and Luka will automatically pick the best model!</span>`
                  }
                </div>
                ${
                  activeAi
                    ? `<button type="button" class="btn small ghost" id="disconnectApkAiKeyBtn">Disconnect</button>`
                    : ""
                }
              </div>
            </div>

            <label class="task-row" style="cursor:pointer;padding:8px 11px">
              <input type="checkbox" id="apkAiEnabledToggle" ${isApkNvidiaAiEnabled() ? "checked" : ""}>
              <span class="small">Enable AI intelligence &amp; full app voice control</span>
            </label>
            <label class="task-row" style="cursor:pointer;padding:8px 11px">
              <input type="checkbox" id="apkCatVoiceToggle" ${isLukaVoiceOutputEnabled() ? "checked" : ""}>
              <span class="small">Cute AI Cat Voice output (Alvin chipmunk · English &amp; සිංහල)</span>
            </label>
            <div class="actions" style="gap:8px">
              <select id="apkVoiceLangSelect" class="field" style="flex:1;min-height:38px" aria-label="Voice input language">
                <option value="en-US" ${getVoiceInputLang() === "en-US" ? "selected" : ""}>Voice Mic: English (en-US)</option>
                <option value="si-LK" ${getVoiceInputLang() === "si-LK" ? "selected" : ""}>Voice Mic: සිංහල (si-LK)</option>
              </select>
              <button type="button" class="btn small" id="testCatVoiceBtn">🔊 Test Cat Voice</button>
            </div>
            <div class="actions wrap" style="gap:8px">
              <select id="apkAiProviderSelect" class="field" style="min-width:155px;width:auto;min-height:38px" aria-label="AI provider detection mode">
                <option value="auto" ${providerPref === "auto" ? "selected" : ""}>Auto-detect (Recommended)</option>
                <option value="google" ${providerPref === "google" ? "selected" : ""}>Google AI (Gemini)</option>
                <option value="openai" ${providerPref === "openai" ? "selected" : ""}>OpenAI (GPT)</option>
                <option value="deepseek" ${providerPref === "deepseek" ? "selected" : ""}>DeepSeek</option>
                <option value="claude" ${providerPref === "claude" ? "selected" : ""}>Anthropic Claude</option>
                <option value="grok" ${providerPref === "grok" ? "selected" : ""}>xAI Grok</option>
                <option value="nvidia" ${providerPref === "nvidia" ? "selected" : ""}>NVIDIA NIM</option>
              </select>
              <input id="apkNvidiaKeyInput" class="field" style="flex:1;min-width:180px" type="password" placeholder="${
                getSavedApkAiKey()
                  ? "Paste a new key to replace current single active key…"
                  : "Paste 1 API key: AIza… / sk-… / sk-ant-… / xai-… / nvapi-…"
              }" autocomplete="off">
            </div>
            <div id="apkAiKeyPreview" class="xs text-accent" style="min-height:15px"></div>
            <div class="actions" style="gap:8px">
              <button type="button" class="btn small primary" id="saveApkNvidiaKeyBtn">Connect Key (1 Active)</button>
              <button type="button" class="btn small" id="testApkNvidiaBtn">Test Luka AI</button>
            </div>
            <div id="apkAiTestResult" class="xs muted" style="min-height:16px"></div>
          </div>
        </article>`;
              })()
            : ""
        }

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
                : `<div class="actions">
                    <button type="button" class="btn primary pill-btn" data-install-app>${icon("Download", 15)} Install Web App</button>
                    <a class="btn pill-btn" href="https://github.com/BhagyaDewmini222/daily-tracker-2027/releases/download/latest-apk/MY-2027-WitchCat.apk" target="_blank" rel="noopener noreferrer">
                      ${icon("Download", 15)} Download Android APK
                    </a>
                  </div>`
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
            <label class="btn" style="cursor:pointer;position:relative">
              Import backup
              <input id="importBackupInput" type="file" accept="application/json" class="sr-only">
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
    const reqBtn = container.querySelector("#reqOsNotifBtn");
    const exactBtn = container.querySelector("#fixExactAlarmBtn");
    if (reqBtn && cap.permission === "granted") {
      reqBtn.textContent = "✓ Device Alerts On";
    }
    if (exactBtn && cap.nativeAndroid && cap.exactAlarm && cap.exactAlarm !== "granted") {
      exactBtn.classList.remove("hidden");
    }
    if (!el) return;
    if (!cap.supported) {
      el.textContent = "This browser doesn't support OS notifications — in-app Luka alerts remain active.";
    } else if (cap.permission !== "granted") {
      el.textContent = cap.nativeAndroid
        ? "Tap 'Enable Device Alerts' to activate native Android alarms (fires even when MY 2027 is closed!)."
        : "Tap 'Enable Device Alerts' to connect MY 2027 to your phone/PC notification center (install to Home Screen first on iPhone/iPad).";
    } else {
      const exactNote =
        cap.nativeAndroid && cap.exactAlarm && cap.exactAlarm !== "granted"
          ? " · ⚠ Tap '⏰ Exact Alarms' so Android fires on the exact second in Doze mode!"
          : "";
      const bgMode = cap.nativeAndroid
        ? `Native Android AlarmManager active ✓ (${cap.pendingCount || 0} background alarms armed)${exactNote}`
        : cap.periodicSyncActive
          ? "Periodic Background Sync active ✓"
          : cap.swReady
            ? "Service Worker device bridge active ✓"
            : "Browser alerts active ✓";
      el.textContent = `${bgMode} · Tap 'Test in 5s (Background)' and minimize the app to verify live device delivery!`;
    }
  });

  container.querySelector("#fixExactAlarmBtn")?.addEventListener("click", async () => {
    await openNativeExactAlarmSettings();
    await syncScheduleToServiceWorker(store.state, store.ui);
    store.notifyToast("Opened Android Exact Alarm settings ✓");
  });

  container.querySelector("#testMinaNotifBtn")?.addEventListener("click", async () => {
    if (store.state.profile.notifications?.sound !== false) playCatBellChime();
    await fireBrowserNotification(
      "Luka Live Test! 🐾",
      "Meow! Your device notifications are purring smoothly!",
      { kind: "test", actionType: "open", target: "Home" }
    );
    store.pushLiveNotices([
      {
        key: `test:${Date.now()}`,
        kind: "test",
        title: "Luka Live Test Bell! 🐾",
        body: "Purrfect! Luka will gently poke you with funny reminders whenever you're missing water, streaks, or goals!",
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

  container.querySelector("#openPermWizardBtn")?.addEventListener("click", () => {
    store.openPermissionWizard?.();
  });

  // APK-Only NVIDIA AI controls (never mounted on public web site!)
  container.querySelector("#apkAiEnabledToggle")?.addEventListener("change", (e) => {
    setApkNvidiaAiEnabled(Boolean(e.target.checked));
    store.notifyToast(e.target.checked ? "Luka NVIDIA AI enabled ✓" : "Switched Luka to Local Brain");
    store.emit();
  });

  container.querySelector("#apkCatVoiceToggle")?.addEventListener("change", (e) => {
    setLukaVoiceOutputEnabled(Boolean(e.target.checked));
    store.notifyToast(e.target.checked ? "Luka cute cat voice enabled 🔊" : "Luka cat voice muted 🔇");
  });

  container.querySelector("#apkVoiceLangSelect")?.addEventListener("change", (e) => {
    setVoiceInputLang(e.target.value);
    store.notifyToast(e.target.value === "si-LK" ? "Voice mic set to සිංහල 🎤" : "Voice mic set to English 🎤");
  });

  container.querySelector("#testCatVoiceBtn")?.addEventListener("click", async () => {
    const out = container.querySelector("#apkAiTestResult");
    const isSi = getVoiceInputLang() === "si-LK";
    if (out) out.textContent = "Playing Luka chipmunk voice… 🔊";
    const ok = await speakLukaCatVoice(
      isSi
        ? "මියාව්! මම ලූකා — ඔයාගේ 2027 දවස සුපිරියටම කරන්න මම උදව් කරන්නම්!"
        : "Meow! I'm Luka, your cheeky little witch-cat assistant — ready to slay 2027 together!",
      { force: true, lang: isSi ? "si" : "en" }
    );
    if (out) {
      const diag = getLastVoiceDiagnostic();
      out.textContent = ok
        ? `✓ Luka Alvin voice played via ${diag.engine} (${diag.voice || "default"})${diag.error ? ` · note: ${diag.error}` : ""}`
        : `⚠ Voice failed: ${diag.error || "Check Android Text-to-Speech settings"}`;
    }
  });

  // Live preview of auto-detected provider & optimal model as user pastes a key!
  const keyInputEl = container.querySelector("#apkNvidiaKeyInput");
  const providerSelEl = container.querySelector("#apkAiProviderSelect");
  const keyPreviewEl = container.querySelector("#apkAiKeyPreview");
  const refreshKeyPreview = () => {
    if (!keyPreviewEl) return;
    const raw = (keyInputEl?.value || "").trim();
    if (!raw) {
      keyPreviewEl.textContent = "";
      return;
    }
    const det = detectAiProviderFromKey(raw, providerSelEl?.value || "auto");
    if (det) {
      keyPreviewEl.className = "xs text-ok";
      keyPreviewEl.textContent = `✦ Detected ${det.name} → Auto-selected model: ${det.primaryModel}`;
    } else {
      keyPreviewEl.className = "xs text-warn";
      keyPreviewEl.textContent = "Key looks too short or unrecognized — paste full key or pick provider above.";
    }
  };
  keyInputEl?.addEventListener("input", refreshKeyPreview);
  providerSelEl?.addEventListener("change", refreshKeyPreview);

  container.querySelector("#disconnectApkAiKeyBtn")?.addEventListener("click", () => {
    disconnectApkAiKey();
    clearLukaAiHistory();
    store.notifyToast("Disconnected active AI key — Luka switched to Local Brain ✓");
    store.emit();
  });

  container.querySelector("#saveApkNvidiaKeyBtn")?.addEventListener("click", () => {
    const val = (keyInputEl?.value || "").trim();
    const pref = providerSelEl?.value || "auto";
    if (!val) {
      store.notifyToast("Paste an API key (Gemini, OpenAI, DeepSeek, Claude, Grok, or NVIDIA) or tap Disconnect.", {
        tone: "error",
      });
      return;
    }
    const det = detectAiProviderFromKey(val, pref);
    if (!det) {
      store.notifyToast("Unrecognized API key format — paste a full key or choose the provider first.", {
        tone: "error",
      });
      return;
    }
    setSavedApkAiKey(val, pref);
    setApkNvidiaAiEnabled(true);
    clearLukaAiHistory();
    store.notifyToast(`Connected ${det.name} (${det.primaryModel}) — previous key replaced ✓`);
    store.emit();
  });

  container.querySelector("#testApkNvidiaBtn")?.addEventListener("click", async () => {
    const out = container.querySelector("#apkAiTestResult");
    const active = getActiveAiProviderInfo();
    if (out) out.textContent = `Waking Luka's ${active ? active.name : "AI"} brain…`;
    const res = await askLukaSmart("Say hello and give me 1 quick motivational tip for today!", store.state, store.ui);
    if (out) {
      out.textContent =
        res.poweredBy === "nvidia-ai"
          ? `✓ ${res.providerName || "AI"} (${res.model}): ${res.reply}`
          : `Local Brain fallback${res.aiDiagnostic ? ` (${res.aiDiagnostic})` : ""}: ${res.reply}`;
    }
  });

  const setAuthMsg = (msg, ok = false) => {
    const el = container.querySelector("#cloudAuthMsg");
    if (!el) return;
    el.className = `xs ${ok ? "text-ok" : "text-danger"}`;
    el.textContent = msg;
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

  container.querySelector("#togglePwdVisBtn")?.addEventListener("click", (e) => {
    const inp = container.querySelector("#cloudPassword");
    if (!inp) return;
    const isPwd = inp.type === "password";
    inp.type = isPwd ? "text" : "password";
    e.currentTarget.textContent = isPwd ? "Hide" : "Show";
  });

  const handleEmailSignIn = async () => {
    const c = getCreds();
    if (!c) return;
    setAuthMsg("Signing in…", true);
    const res = await store.sync.signInEmail(c.email, c.password);
    if (!res.ok) setAuthMsg(res.error);
    else store.notifyToast("Signed in to Firebase cloud sync ✓");
  };

  container.querySelector("#cloudAuthForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    handleEmailSignIn();
  });

  container.querySelector("#cloudSignUpBtn")?.addEventListener("click", async () => {
    const c = getCreds();
    if (!c) return;
    setAuthMsg("Creating account…", true);
    const res = await store.sync.signUpEmail(c.email, c.password);
    if (!res.ok) setAuthMsg(res.error);
    else store.notifyToast("Account created & cloud sync enabled ✓");
  });

  container.querySelector("#cloudGoogleBtn")?.addEventListener("click", async () => {
    setAuthMsg("Opening Google Sign-In…", true);
    const res = await store.sync.signInGoogle();
    if (!res.ok) setAuthMsg(res.error);
    else if (!res.redirected) store.notifyToast("Signed in with Google ✓");
  });

  container.querySelector("#cloudForgotBtn")?.addEventListener("click", async () => {
    const email = (container.querySelector("#cloudEmail")?.value || "").trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setAuthMsg("Enter your email address above first to reset your password.");
      return;
    }
    setAuthMsg("Sending reset email…", true);
    const res = await store.sync.sendPasswordReset(email);
    if (!res.ok) setAuthMsg(res.error);
    else setAuthMsg("Password reset link sent! Check your inbox/spam folder.", true);
  });

  container.querySelector("#cloudAnonBtn")?.addEventListener("click", async () => {
    setAuthMsg("Connecting guest cloud sync…", true);
    const res = await store.sync.signInAnonymous();
    if (!res.ok) setAuthMsg(res.error);
    else store.notifyToast("Guest cloud sync enabled ✓");
  });

  container.querySelector("#upgradeGuestForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = (container.querySelector("#upgradeEmail")?.value || "").trim();
    const password = container.querySelector("#upgradePassword")?.value || "";
    const msgEl = container.querySelector("#upgradeMsg");
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (msgEl) msgEl.textContent = "Enter a valid email address.";
      return;
    }
    if (password.length < 6) {
      if (msgEl) msgEl.textContent = "Password must be at least 6 characters.";
      return;
    }
    if (msgEl) msgEl.textContent = "Linking account…";
    const res = await store.sync.upgradeAnonymousToEmail(email, password);
    if (!res.ok) {
      if (msgEl) msgEl.textContent = res.error;
    } else {
      store.notifyToast("Guest account upgraded to permanent Email login ✓");
    }
  });

  container.querySelector("#syncNowBtn")?.addEventListener("click", async () => {
    const res = await store.sync.pushNow(store.state);
    store.notifyToast(res.ok ? "Synced to cloud ✓" : res.error, { tone: res.ok ? "info" : "error" });
  });

  container.querySelector("#pullCloudBtn")?.addEventListener("click", async () => {
    const res = await store.sync.pullFromCloud({ isInitialPull: true });
    store.notifyToast(res.ok ? "Cloud data checked & merged ✓" : res.error, {
      tone: res.ok ? "info" : "error",
    });
  });

  container.querySelector("#testConnBtn")?.addEventListener("click", async () => {
    store.notifyToast("Testing Firebase connection…");
    store.ui.cloudDiagnostic = await store.sync.testConnection();
    store.emit();
  });

  container.querySelector("#signOutBtn")?.addEventListener("click", async () => {
    const res = await store.sync.signOut();
    store.ui.cloudDiagnostic = null;
    store.notifyToast(res.ok ? "Signed out — local data safely kept" : res.error);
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
