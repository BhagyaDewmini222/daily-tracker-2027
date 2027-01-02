/**
 * Application entry point for MY 2027 • Witch's Black Cat Dashboard.
 * - Registers Service Worker & PWA Install manager (Desktop + Android + iOS Safari)
 * - Mounts GPU-composited Witch Forest motion background
 * - Provides global Arcane Time Picker modal + accessible focus management & `inert` isolation
 * - Preserves mobile scroll position & supports swipe-to-close on mobile overlays
 */

import { AppStore } from "./core/store.js";
import { initNativeAndroidShell, isNativeAndroidApk } from "./services/nativeAndroid.js";
import { startSchedulers } from "./services/notifications.js";
import { PwaManager } from "./services/pwa.js";
import { applyPerformanceTierToDom, detectMobilePerformanceTier } from "./utils/mobilePerf.js";
import { decorateSpookyBranches } from "./views/branchBorders.js";
import { renderCalendarView } from "./views/calendarView.js";
import {
  renderChrome,
  renderConfirmModal,
  renderDueAlerts,
  showToast,
} from "./views/components.js";
import { BlackCatSpirit } from "./views/catSpirit.js";
import { WitchForestBackdrop } from "./views/forestBackdrop.js";
import { renderGoalsView } from "./views/goalsView.js";
import { renderHabitsView } from "./views/habitsView.js";
import { renderHomeView } from "./views/homeView.js";
import { renderJournalView } from "./views/journalView.js";
import { renderMoneyView } from "./views/moneyView.js";
import { renderMoodView } from "./views/moodView.js";
import { PermissionOnboardingModal } from "./views/permissionOnboarding.js";
import { renderProfileView } from "./views/profileView.js";
import { renderProgressView } from "./views/progressView.js";
import { renderRemindersView } from "./views/remindersView.js";
import { renderWorkoutView } from "./views/workoutView.js";
import { ArcaneTimePicker } from "./views/timePicker.js";

const VIEW_MAP = {
  Home: renderHomeView,
  Calendar: renderCalendarView,
  Progress: renderProgressView,
  Goals: renderGoalsView,
  Workout: renderWorkoutView,
  Habits: renderHabitsView,
  Journal: renderJournalView,
  Mood: renderMoodView,
  Money: renderMoneyView,
  Reminders: renderRemindersView,
  Profile: renderProfileView,
};

function updateLiveClocks(now) {
  const shortTime = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const fullTime = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const sb = document.getElementById("clockSidebar");
  if (sb) sb.textContent = fullTime;
  const mb = document.getElementById("clockMobile");
  if (mb) mb.textContent = shortTime;
  const heroTime = document.getElementById("clockHeroDigital");
  if (heroTime) heroTime.textContent = shortTime;

  const h = now.getHours() % 12;
  const m = now.getMinutes();
  const s = now.getSeconds();
  const hHand = document.getElementById("clockHourHand");
  const mHand = document.getElementById("clockMinHand");
  const sHand = document.getElementById("clockSecHand");
  if (hHand) hHand.setAttribute("transform", `rotate(${h * 30 + m * 0.5} 50 50)`);
  if (mHand) mHand.setAttribute("transform", `rotate(${m * 6 + s * 0.1} 50 50)`);
  if (sHand) sHand.setAttribute("transform", `rotate(${s * 6} 50 50)`);
}

function bindTouchSwipeGestures(store, { sidebarEl, moreSheetEl }) {
  let sx = 0;
  let sy = 0;
  sidebarEl?.addEventListener(
    "touchstart",
    (e) => {
      if (!store.ui.mobileDrawerOpen || e.touches.length !== 1) return;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    },
    { passive: true }
  );
  sidebarEl?.addEventListener(
    "touchend",
    (e) => {
      if (!store.ui.mobileDrawerOpen || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = Math.abs(e.changedTouches[0].clientY - sy);
      if (dx < -60 && dy < 70) store.toggleMobileDrawer(false);
    },
    { passive: true }
  );

  let my = 0;
  moreSheetEl?.addEventListener(
    "touchstart",
    (e) => {
      if (!store.ui.moreMenuOpen || e.touches.length !== 1) return;
      my = e.touches[0].clientY;
    },
    { passive: true }
  );
  moreSheetEl?.addEventListener(
    "touchend",
    (e) => {
      if (!store.ui.moreMenuOpen || !e.changedTouches.length) return;
      const dy = e.changedTouches[0].clientY - my;
      if (dy > 55) store.toggleMoreMenu(false);
    },
    { passive: true }
  );
}

function boot() {
  const store = new AppStore();
  const pwa = new PwaManager();
  let lastRenderedPage = null;
  let enterAnimTimer = null;
  let hadModalOpen = false;
  let modalReturnFocus = null;

  const els = {
    forestEl: document.getElementById("forestBackdrop"),
    workspaceColEl: document.querySelector(".workspace-col"),
    sidebarEl: document.getElementById("sidebar"),
    drawerBackdropEl: document.getElementById("drawerBackdrop"),
    bottomNavEl: document.getElementById("bottomnav"),
    moreSheetEl: document.getElementById("moreSheet"),
    timePickerEl: document.getElementById("timePickerModal"),
    permissionModalEl: document.getElementById("permissionModal"),
    confirmModalEl: document.getElementById("confirmModal"),
    catSpiritHostEl: document.getElementById("catSpiritHost"),
    pageEl: document.getElementById("page"),
    menuBtnEl: document.getElementById("menuBtn"),
    backBtnMobileEl: document.getElementById("backBtnMobile"),
    mobileSyncMiniEl: document.getElementById("mobileSyncMini"),
    dueAlertsEl: document.getElementById("dueAlerts"),
    toastStackEl: document.getElementById("toastStack"),
  };

  // Attach PWA, Arcane Time Picker & First-Run Permission Wizard helpers to store
  const timePicker = new ArcaneTimePicker(els.timePickerEl);
  const permWizard = new PermissionOnboardingModal(els.permissionModalEl, store);
  store.ui.pwa = pwa.getState();
  store.openTimePicker = (opts) => timePicker.open(opts);
  store.openDatePicker = (opts) => timePicker.open({ ...opts, mode: "date" });
  store.openMonthPicker = (opts) => timePicker.open({ ...opts, mode: "month" });
  store.openPermissionWizard = () => permWizard.show();
  store.triggerInstallApp = async () => {
    const res = await pwa.triggerInstall();
    if (res.outcome === "accepted") {
      store.notifyToast("MY 2027 installed to your device ✓");
    } else if (res.outcome === "already-installed") {
      store.notifyToast("Already running as an installed app ✓");
    } else if (res.outcome === "guide") {
      store.requestConfirm({
        title: res.isIOS ? "Install on iPhone / iPad" : "Install MY 2027 App",
        message: res.isIOS
          ? "In Safari, tap the Share button (square with upward arrow) at the bottom, then choose 'Add to Home Screen' for the full-screen Black Cat app."
          : "In Chrome, Edge, or Brave, click the Install icon in the address bar (or open the browser menu ⋮ → 'Install MY 2027' / 'Add to Home screen'). Make sure you are visiting over HTTPS or localhost.",
        confirmLabel: "Got it",
        onConfirm: () => {},
      });
    }
  };

  pwa.subscribe((snap) => {
    store.ui.pwa = snap;
    store.emit();
  });

  pwa.init({
    onUpdateReady: () => {
      showToast(els.toastStackEl, "New MY 2027 update ready", {
        actionLabel: "Refresh",
        onAction: () => pwa.applyPendingUpdate(),
      });
    },
  });

  // Detect hardware performance tier immediately (lite / balanced / high) for smooth mobile UX!
  const syncPerfTier = () => applyPerformanceTierToDom(detectMobilePerformanceTier());
  syncPerfTier();
  window.addEventListener("resize", syncPerfTier, { passive: true });

  // Mount Witch Forest Motion Background & Portable Black Cat Spirit Familiar
  const forest = new WitchForestBackdrop(els.forestEl);
  forest.mount(store.state.profile.ambientMotion !== false);
  const catSpirit = new BlackCatSpirit(els.catSpiritHostEl, store);
  catSpirit.mount();

  function renderAll() {
    const pageChanged = lastRenderedPage !== store.ui.page;
    const savedScrollY = window.scrollY;
    lastRenderedPage = store.ui.page;

    const motionOn = store.state.profile.ambientMotion !== false;
    forest.setEnabled(motionOn);
    document.body.classList.toggle("motion-paused", !motionOn);
    document.documentElement.dataset.density = store.state.profile.mobileDensity || "compact";

    // Accessible focus capture, inert background & body scroll lock on overlays
    const modalNowOpen = Boolean(store.ui.confirmModal) || store.ui.moreMenuOpen;
    if (modalNowOpen && !hadModalOpen) {
      modalReturnFocus = document.activeElement;
    }

    const overlayOpen =
      store.ui.mobileDrawerOpen || store.ui.moreMenuOpen || Boolean(store.ui.confirmModal);
    document.body.classList.toggle("scroll-locked", overlayOpen);
    if (els.workspaceColEl) {
      els.workspaceColEl.inert = modalNowOpen;
    }

    renderChrome(store, els);
    renderDueAlerts(store, els.dueAlertsEl);
    renderConfirmModal(store, els.confirmModalEl);

    if (modalNowOpen && !hadModalOpen) {
      const target = store.ui.confirmModal
        ? els.confirmModalEl?.querySelector("[data-confirm-ok]")
        : els.moreSheetEl?.querySelector("[data-close-more]");
      target?.focus();
    } else if (!modalNowOpen && hadModalOpen) {
      if (modalReturnFocus && typeof modalReturnFocus.focus === "function") {
        modalReturnFocus.focus();
      }
      modalReturnFocus = null;
    }
    hadModalOpen = modalNowOpen;

    const viewFn = VIEW_MAP[store.ui.page] || renderHomeView;
    if (els.pageEl) {
      if (pageChanged) {
        els.pageEl.classList.remove("page-entering");
        clearTimeout(enterAnimTimer);
      }
      viewFn(els.pageEl, store);
      if (pageChanged) {
        void els.pageEl.offsetWidth;
        els.pageEl.classList.add("page-entering");
        enterAnimTimer = setTimeout(() => {
          els.pageEl.classList.remove("page-entering");
        }, 520);
        window.scrollTo({ top: 0, behavior: "instant" });
      } else if (Math.abs(window.scrollY - savedScrollY) > 2) {
        window.scrollTo({ top: savedScrollY, behavior: "instant" });
      }
    }

    document.title = `MY ${store.state.profile.targetYear || 2027} • ${store.ui.page}`;
    // Scope branch SVG decoration to changed regions (avoids full-document scan on every tap!)
    if (els.pageEl) decorateSpookyBranches(els.pageEl);
    if (els.sidebarEl) decorateSpookyBranches(els.sidebarEl);
    if (els.dueAlertsEl && !els.dueAlertsEl.classList.contains("hidden")) {
      decorateSpookyBranches(els.dueAlertsEl);
    }
    if (els.moreSheetEl && store.ui.moreMenuOpen) decorateSpookyBranches(els.moreSheetEl);
    if (els.confirmModalEl && store.ui.confirmModal) decorateSpookyBranches(els.confirmModalEl);
    updateLiveClocks(new Date());
  }

  let scheduler = null;
  store.subscribe(() => {
    renderAll();
    scheduler?.syncNow();
  });
  store.onToast((msg, opts) => showToast(els.toastStackEl, msg, opts));

  // Global delegated chrome events
  document.addEventListener("click", (e) => {
    const navBtn = e.target.closest("[data-nav]");
    if (navBtn) {
      store.navigate(navBtn.dataset.nav);
      return;
    }
    if (e.target.closest("[data-open-timetable]")) {
      store.toggleMobileDrawer(false);
      store.toggleMoreMenu(false);
      store.openTimetableBuilder();
      setTimeout(() => {
        document.getElementById("timetableEditorCard")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
      return;
    }
    if (e.target.closest("[data-install-app]")) {
      store.toggleMoreMenu(false);
      store.toggleMobileDrawer(false);
      store.triggerInstallApp();
      return;
    }
    if (e.target.closest("[data-toggle-ambient]")) {
      store.toggleAmbientMotion();
      return;
    }
    if (e.target.closest("[data-toggle-drawer]")) {
      store.toggleMobileDrawer();
      return;
    }
    if (e.target.closest("[data-close-drawer]")) {
      store.toggleMobileDrawer(false);
      return;
    }
    if (e.target.closest("[data-toggle-more]")) {
      store.toggleMoreMenu();
      return;
    }
    if (e.target.closest("[data-close-more]")) {
      store.toggleMoreMenu(false);
      return;
    }
    if (e.target.closest("[data-confirm-ok]")) {
      store.resolveConfirm(true);
      return;
    }
    if (e.target.closest("[data-confirm-cancel]")) {
      store.resolveConfirm(false);
      return;
    }
    const snoozeBtn = e.target.closest("[data-alert-snooze]");
    if (snoozeBtn) {
      store.snoozeReminder(snoozeBtn.dataset.alertSnooze, Number(snoozeBtn.dataset.minutes) || 15);
      return;
    }
    const doneBtn = e.target.closest("[data-alert-done]");
    if (doneBtn) {
      store.toggleReminderDone(doneBtn.dataset.alertDone);
      return;
    }
    const dismissBtn = e.target.closest("[data-alert-dismiss]");
    if (dismissBtn) {
      store.dismissDueAlert(dismissBtn.dataset.alertDismiss);
      return;
    }
    const noticeDismiss = e.target.closest("[data-notice-dismiss]");
    if (noticeDismiss) {
      store.dismissLiveNotice(noticeDismiss.dataset.noticeDismiss);
      return;
    }
    const noticeAct = e.target.closest("[data-notice-action]");
    if (noticeAct) {
      const act = noticeAct.dataset.noticeAction;
      const target = noticeAct.dataset.noticeTarget;
      const key = noticeAct.dataset.noticeKey;
      store.dismissLiveNotice(key);
      if (act === "add-water") {
        const cur = store.state.days[store.ui.today]?.water || 0;
        store.setWaterCount(cur + 1, store.ui.today);
        store.notifyToast("Hydration +1 glass! Luka approves 💧");
      } else if (act === "toggle-habit" && target) {
        store.toggleHabit(target, store.ui.today);
      } else if (act === "rem-done" && target) {
        store.toggleReminderDone(target);
      } else if (act === "navigate" && target) {
        store.navigate(target);
      }
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (timePicker.isOpen()) timePicker.close();
      else if (store.ui.confirmModal) store.resolveConfirm(false);
      else if (store.ui.moreMenuOpen) store.toggleMoreMenu(false);
      else if (store.ui.mobileDrawerOpen) store.toggleMobileDrawer(false);
    }
  });

  els.backBtnMobileEl?.addEventListener("click", () => store.goBack());
  bindTouchSwipeGestures(store, els);

  window.addEventListener("error", (e) => {
    console.error("Runtime error:", e.error || e.message);
    showToast(els.toastStackEl, "Something went wrong — your data is safe.", { tone: "error" });
  });
  window.addEventListener("unhandledrejection", (e) => {
    console.error("Unhandled rejection:", e.reason);
  });

  renderAll();

  const handleNotificationAction = (payload) => {
    if (!payload) return;
    if (payload.action === "rem-done" && payload.targetId) {
      store.toggleReminderDone(payload.targetId);
    } else if (payload.action === "snooze" && payload.targetId) {
      store.snoozeReminder(payload.targetId, 60);
    } else if (payload.action === "add-water") {
      const cur = store.state.days[store.ui.today]?.water || 0;
      store.setWaterCount(cur + 1, store.ui.today);
      store.notifyToast("Hydration +1 glass from device alert! 💧");
    } else if (payload.action === "toggle-habit" && payload.targetId) {
      store.toggleHabit(payload.targetId, store.ui.today);
    } else if (payload.target) {
      store.navigate(payload.target);
    }
  };

  if (isNativeAndroidApk()) {
    store.ui.pwa = { ...store.ui.pwa, installed: true };
    initNativeAndroidShell({ store, timePicker, onNotificationAction: handleNotificationAction });
  }

  scheduler = startSchedulers({
    onClockTick: (now) => updateLiveClocks(now),
    getStore: () => store,
    onDueReminders: (due) => store.markRemindersNotified(due),
    onLiveNotices: (notices) => store.pushLiveNotices(notices),
    onMidnight: () => store.handleMidnightRollover(),
    onNotificationAction: handleNotificationAction,
  });

  store.sync.startPassiveSync();

  // Dismiss cute Luka splash loader smoothly, then launch first-run permission setup if needed!
  const splashEl = document.getElementById("appSplashLoader");
  const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  const dismissSplash = () => {
    if (splashEl) {
      splashEl.classList.add("loader-done");
      setTimeout(() => splashEl.remove(), reducedMotion ? 20 : 380);
    }
    permWizard.maybePromptOnFirstRun();
  };
  setTimeout(dismissSplash, reducedMotion ? 60 : 580);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
