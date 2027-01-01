/**
 * Progressive Web App (PWA) Installation & Service Worker Manager.
 * - Registers `./sw.js` cleanly for full offline app-shell support.
 * - Captures `beforeinstallprompt` on Desktop Chrome/Edge & Android Chrome for 1-tap native install.
 * - Detects iOS Safari and standalone installed mode to show tailored Add-to-Home-Screen guidance.
 * - Notifies when a newer Service Worker version is ready to activate.
 */

import { isNativeAndroidApk } from "./nativeAndroid.js";

export class PwaManager {
  constructor() {
    this.deferredPrompt = null;
    this.installed = this.detectStandalone();
    this.isIOS = this.detectIOS();
    this.swRegistration = null;
    this.updateWaiting = false;
    this.listeners = new Set();
  }

  detectStandalone() {
    if (typeof window === "undefined") return false;
    return (
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      window.matchMedia?.("(display-mode: window-controls-overlay)")?.matches ||
      window.navigator?.standalone === true
    );
  }

  detectIOS() {
    if (typeof navigator === "undefined") return false;
    const ua = navigator.userAgent || "";
    return /iPhone|iPad|iPod/i.test(ua) || (ua.includes("Mac") && "ontouchend" in document);
  }

  getState() {
    return {
      installed: this.installed,
      canPromptNative: Boolean(this.deferredPrompt) && !this.installed,
      isIOS: this.isIOS,
      canShowInstallAction: !this.installed,
      updateWaiting: this.updateWaiting,
    };
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    const snap = this.getState();
    for (const fn of this.listeners) fn(snap);
  }

  init({ onUpdateReady = null } = {}) {
    if (typeof window === "undefined") return;

    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      this.deferredPrompt = e;
      this.emit();
    });

    window.addEventListener("appinstalled", () => {
      this.installed = true;
      this.deferredPrompt = null;
      this.emit();
    });

    const mq = window.matchMedia?.("(display-mode: standalone)");
    mq?.addEventListener?.("change", (e) => {
      this.installed = e.matches;
      this.emit();
    });

    // CRITICAL FOR ANDROID APK: All files are already bundled locally inside the APK!
    // Never register sw.js in the APK — and if an older APK's Service Worker is currently controlling
    // this WebView, unregister it, wipe all stale caches, and do a 1-time clean reload so fresh APK JS & key load immediately!
    if (isNativeAndroidApk()) {
      const hadController = Boolean("serviceWorker" in navigator && navigator.serviceWorker.controller);
      const tasks = [];
      if ("serviceWorker" in navigator) {
        tasks.push(
          navigator.serviceWorker
            .getRegistrations()
            .then((regs) => Promise.all(regs.map((r) => r.unregister().catch(() => {}))))
            .catch(() => {})
        );
      }
      if (typeof caches !== "undefined" && caches.keys) {
        tasks.push(
          caches
            .keys()
            .then((keys) => Promise.all(keys.map((k) => caches.delete(k).catch(() => {}))))
            .catch(() => {})
        );
      }
      if (hadController) {
        Promise.all(tasks).finally(() => {
          try {
            if (!sessionStorage.getItem("my2027_apk_sw_cleared")) {
              sessionStorage.setItem("my2027_apk_sw_cleared", "1");
              window.location.reload();
            }
          } catch {
            // ignore
          }
        });
      }
      return;
    }

    // Register Service Worker only on Web PWA secure contexts (HTTPS or localhost)
    if (
      "serviceWorker" in navigator &&
      (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")
    ) {
      navigator.serviceWorker
        .register("./sw.js", { scope: "./" })
        .then((reg) => {
          this.swRegistration = reg;
          if (reg.waiting) {
            this.updateWaiting = true;
            this.emit();
            onUpdateReady?.();
          }
          reg.addEventListener("updatefound", () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (installing.state === "installed" && navigator.serviceWorker.controller) {
                this.updateWaiting = true;
                this.emit();
                onUpdateReady?.();
              }
            });
          });
        })
        .catch((err) => {
          console.info("Service Worker registration skipped:", err?.message);
        });
    }
  }

  /**
   * Triggers native browser install dialog when available,
   * otherwise returns `{ outcome: "guide" }` so the UI can show clean manual browser instructions.
   */
  async triggerInstall() {
    if (this.installed) {
      return { outcome: "already-installed" };
    }
    if (this.deferredPrompt) {
      const promptEvent = this.deferredPrompt;
      this.deferredPrompt = null;
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice?.outcome === "accepted") {
          this.installed = true;
        }
        this.emit();
        return { outcome: choice?.outcome || "dismissed" };
      } catch {
        this.emit();
        return { outcome: "guide" };
      }
    }
    return { outcome: "guide", isIOS: this.isIOS };
  }

  applyPendingUpdate() {
    if (this.swRegistration?.waiting) {
      this.swRegistration.waiting.postMessage({ type: "SKIP_WAITING" });
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        window.location.reload();
      });
    } else {
      window.location.reload();
    }
  }
}
