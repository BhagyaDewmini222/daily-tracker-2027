/**
 * Friendly First-Run Permissions Wizard for MY 2027 (Web PWA + Standalone Android APK).
 * - Requests Notifications (for background reminders & Luka nudges) and Location (for live local weather)
 *   before starting the app so every feature works smoothly without silent errors.
 * - Remembers completion in localStorage (`my2027_perms_onboarded_v1`) so it never nags again,
 *   and can be re-opened anytime from Settings.
 */

import {
  getBackgroundNotificationCapabilities,
  requestNotificationPermission,
  syncScheduleToServiceWorker,
} from "../services/notifications.js";
import {
  getMicPermissionStatus,
  requestMicPermission,
} from "../services/lukaVoice.js";
import { isNativeAndroidApk } from "../services/nativeAndroid.js";
import {
  getLocationPermissionStatus,
  requestLocationPermissionForWeather,
} from "../services/weather.js";
import { esc } from "../utils/format.js";
import { decorateSpookyBranches } from "./branchBorders.js";
import { icon, renderCatAvatar } from "./icons.js";

export const PERMS_ONBOARDED_KEY = "my2027_perms_onboarded_v1";

export function hasCompletedPermissionOnboarding() {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(PERMS_ONBOARDED_KEY) === "1";
  } catch {
    return false;
  }
}

export function markPermissionOnboardingDone() {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(PERMS_ONBOARDED_KEY, "1");
    }
  } catch {
    // ignore storage errors
  }
}

function statusPill(status) {
  if (status === "granted") return `<span class="badge badge-ok">Allowed ✓</span>`;
  if (status === "denied") return `<span class="badge badge-warn">Blocked</span>`;
  if (status === "unsupported") return `<span class="badge">Fallback ready</span>`;
  return `<span class="badge">Needed</span>`;
}

export class PermissionOnboardingModal {
  constructor(hostEl, store) {
    this.host = hostEl;
    this.store = store;
    this.open = false;
    this.busy = false;
    this.state = {
      notif: "prompt",
      location: "prompt",
      mic: "unsupported",
    };
  }

  async refreshStatuses() {
    const [notifCap, locStatus, micStatus] = await Promise.all([
      getBackgroundNotificationCapabilities().catch(() => ({ permission: "prompt" })),
      getLocationPermissionStatus().catch(() => "prompt"),
      getMicPermissionStatus().catch(() => "unsupported"),
    ]);
    this.state.notif = notifCap?.permission || "prompt";
    this.state.location = locStatus || "prompt";
    this.state.mic = micStatus || "unsupported";
    return this.state;
  }

  async maybePromptOnFirstRun() {
    if (hasCompletedPermissionOnboarding()) {
      // Auto-load weather silently on startup if already onboarded & idle!
      if (this.store.ui.weather?.status === "idle") {
        this.store.loadWeather(false, { silent: true });
      }
      return false;
    }

    await this.refreshStatuses();
    if (this.state.notif === "granted" && this.state.location === "granted") {
      markPermissionOnboardingDone();
      this.store.loadWeather(false, { silent: true });
      return false;
    }

    this.show();
    return true;
  }

  async show() {
    if (!this.host) return;
    await this.refreshStatuses();
    this.open = true;
    this.host.classList.remove("hidden");
    this.host.setAttribute("aria-hidden", "false");
    document.body?.classList.add("scroll-locked");
    this.render();
  }

  close({ markDone = true } = {}) {
    if (!this.host) return;
    if (markDone) markPermissionOnboardingDone();
    this.open = false;
    this.host.classList.add("hidden");
    this.host.setAttribute("aria-hidden", "true");
    this.host.innerHTML = "";
    document.body?.classList.remove("scroll-locked");
    // Always fetch weather gracefully (uses GPS if granted or IP fallback seamlessly!)
    if (this.store.ui.weather?.status === "idle") {
      this.store.loadWeather(false, { silent: true });
    }
  }

  render() {
    if (!this.host || !this.open) return;
    const allGranted = this.state.notif === "granted" && this.state.location === "granted";

    this.host.innerHTML = `
      <div class="overlay-backdrop" data-perm-skip></div>
      <div class="confirm-dialog perm-dialog" role="dialog" aria-modal="true" aria-labelledby="permModalTitle">
        <div class="perm-head">
          <div class="perm-avatar-wrap">${renderCatAvatar(52)}</div>
          <div>
            <div class="xs text-accent" style="font-weight:700;letter-spacing:0.08em;text-transform:uppercase">✦ Quick Setup With Luka</div>
            <h2 id="permModalTitle" class="card-title" style="margin:2px 0 4px">Enable Magic Permissions</h2>
            <p class="xs muted" style="margin:0;line-height:1.45">
              Allow these so Luka's background reminders and live local weather work smoothly right away!
            </p>
          </div>
        </div>

        <div class="stack-sm" style="margin:14px 0">
          <div class="inner-tile perm-row">
            <div class="perm-row-info">
              <div class="small" style="font-weight:700">🔔 Reminders &amp; Background Alerts</div>
              <div class="xs muted">Luka reminds you of tasks, hydration &amp; streaks even outside the app.</div>
            </div>
            <div class="perm-row-right">
              ${statusPill(this.state.notif)}
              ${
                this.state.notif !== "granted" && this.state.notif !== "unsupported"
                  ? `<button type="button" class="btn small" data-perm-one="notif" ${this.busy ? "disabled" : ""}>Allow</button>`
                  : ""
              }
            </div>
          </div>

          <div class="inner-tile perm-row">
            <div class="perm-row-info">
              <div class="small" style="font-weight:700">📍 Location for Live Weather</div>
              <div class="xs muted">Detects your local temperature &amp; sky automatically on Home.</div>
            </div>
            <div class="perm-row-right">
              ${statusPill(this.state.location)}
              ${
                this.state.location !== "granted" && this.state.location !== "unsupported"
                  ? `<button type="button" class="btn small" data-perm-one="location" ${this.busy ? "disabled" : ""}>Allow</button>`
                  : ""
              }
            </div>
          </div>

          ${
            isNativeAndroidApk()
              ? `<div class="inner-tile perm-row">
                  <div class="perm-row-info">
                    <div class="small" style="font-weight:700">🎤 Microphone for Luka Voice Commands</div>
                    <div class="xs muted">Talk directly to Luka in English or සිංහල to manage tasks, money &amp; reminders!</div>
                  </div>
                  <div class="perm-row-right">
                    ${statusPill(this.state.mic)}
                    ${
                      this.state.mic !== "granted" && this.state.mic !== "unsupported"
                        ? `<button type="button" class="btn small" data-perm-one="mic" ${this.busy ? "disabled" : ""}>Allow</button>`
                        : ""
                    }
                  </div>
                </div>`
              : ""
          }

          <div class="inner-tile perm-row">
            <div class="perm-row-info">
              <div class="small" style="font-weight:700">🖼️ Local Storage &amp; Photo Cache</div>
              <div class="xs muted">Keeps your Photo of the Day, tasks &amp; offline data safe on device.</div>
            </div>
            <div class="perm-row-right">
              <span class="badge badge-ok">Ready ✓</span>
            </div>
          </div>
        </div>

        <div class="stack-sm" style="gap:8px">
          <button type="button" class="btn primary" id="permAllowAllBtn" style="width:100%;justify-content:center" ${
            this.busy ? "disabled" : ""
          }>
            ${icon("Sparkle", 15)}
            ${
              this.busy
                ? "Requesting permissions…"
                : allGranted
                  ? "All Set — Enter MY 2027 ✨"
                  : "Allow All & Start MY 2027"
            }
          </button>
          <button type="button" class="btn small ghost" data-perm-skip style="width:100%;justify-content:center" ${
            this.busy ? "disabled" : ""
          }>
            Skip for now (you can enable anytime in Settings)
          </button>
        </div>
      </div>
    `;

    decorateSpookyBranches(this.host);

    this.host.querySelectorAll("[data-perm-skip]").forEach((el) => {
      el.addEventListener("click", () => this.close({ markDone: true }));
    });

    this.host.querySelector("[data-perm-one='notif']")?.addEventListener("click", async () => {
      this.busy = true;
      this.render();
      const res = await requestNotificationPermission();
      this.state.notif = res;
      if (res === "granted") {
        await syncScheduleToServiceWorker(this.store.state, this.store.ui);
      }
      this.busy = false;
      this.render();
    });

    this.host.querySelector("[data-perm-one='location']")?.addEventListener("click", async () => {
      this.busy = true;
      this.render();
      this.state.location = await requestLocationPermissionForWeather();
      this.busy = false;
      this.render();
    });

    this.host.querySelector("[data-perm-one='mic']")?.addEventListener("click", async () => {
      this.busy = true;
      this.render();
      this.state.mic = await requestMicPermission();
      this.busy = false;
      this.render();
    });

    this.host.querySelector("#permAllowAllBtn")?.addEventListener("click", async () => {
      if (allGranted) {
        this.close({ markDone: true });
        return;
      }
      this.busy = true;
      this.render();

      if (this.state.notif !== "granted" && this.state.notif !== "unsupported") {
        this.state.notif = await requestNotificationPermission();
        if (this.state.notif === "granted") {
          await syncScheduleToServiceWorker(this.store.state, this.store.ui);
        }
      }

      if (this.state.location !== "granted" && this.state.location !== "unsupported") {
        this.state.location = await requestLocationPermissionForWeather();
      }

      if (isNativeAndroidApk() && this.state.mic !== "granted" && this.state.mic !== "unsupported") {
        this.state.mic = await requestMicPermission();
      }

      this.busy = false;
      this.render();
      this.store.notifyToast("Luka's permissions are ready! Welcome to MY 2027 🐾✨");
      setTimeout(() => this.close({ markDone: true }), 420);
    });
  }
}
