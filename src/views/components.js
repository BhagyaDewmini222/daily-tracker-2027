/**
 * Shared UI Chrome matching UIs/D1.jpg structure in Dark Evil-Purple Witch's Black Cat theme:
 * - Persistent Desktop Sidebar (Brand + Level Card + Grouped Nav + Privacy/Sync Footer)
 * - Mobile Topbar + Slide-out Sidebar Drawer + Bottom Tab Bar + "More" Sheet
 * - Accessible Confirmation Modal & Interactive Toast Stack (with 1-click Undo)
 * - In-app Due Reminder Alert Banners
 */

import { PAGES } from "../core/store.js";
import { computeUserLevel } from "../domain/algorithms.js";
import { esc } from "../utils/format.js";
import { icon, renderCatAvatar, renderCatBrandMark } from "./icons.js";

const NAV_GROUPS = ["PLAN", "RITUALS", "LIFE", "YOU"];

export function renderChrome(
  store,
  {
    sidebarEl,
    drawerBackdropEl,
    bottomNavEl,
    moreSheetEl,
    menuBtnEl,
    backBtnMobileEl,
    mobileSyncMiniEl,
  }
) {
  const { state, ui } = store;
  const { page, navHistory, moreMenuOpen, mobileDrawerOpen, syncStatus, syncMessage } = ui;
  const levelInfo = computeUserLevel(state);
  const displayName = state.profile.name || "Night Witch";

  const dotClass =
    syncStatus === "synced"
      ? "dot-ok"
      : syncStatus === "syncing"
      ? "dot-busy"
      : syncStatus === "error" || syncStatus === "offline"
      ? "dot-warn"
      : "dot-local";

  if (sidebarEl) {
    sidebarEl.classList.toggle("open", mobileDrawerOpen);
    const groupsHtml = NAV_GROUPS.map((group) => {
      const items = PAGES.filter((p) => p.group === group);
      return `
        <div>
          <div class="nav-group-label">${group}</div>
          <div class="nav-group-list">
            ${items
              .map(
                (p) => `
                <button type="button" class="sidebar-link ${page === p.id ? "active" : ""}" data-nav="${
                  p.id
                }" aria-current="${page === p.id ? "page" : "false"}">
                  ${icon(p.id, 17)}
                  <span>${esc(p.label)}</span>
                </button>`
              )
              .join("")}
          </div>
        </div>`;
    }).join("");

    sidebarEl.innerHTML = `
      <div class="sidebar-brand">
        ${renderCatBrandMark()}
        <div class="sidebar-brand-text">
          <div class="sidebar-brand-title">MY ${state.profile.targetYear || 2027}</div>
          <div class="sidebar-brand-sub">Witch's black cat sanctuary, planned.</div>
        </div>
      </div>

      <button type="button" class="sidebar-profile-card" data-nav="Profile" aria-label="Open profile and settings">
        ${renderCatAvatar(38)}
        <div class="sidebar-profile-meta">
          <div class="sidebar-profile-name">${esc(displayName)}</div>
          <div class="sidebar-profile-rank tabular">Level ${levelInfo.level} · ${esc(levelInfo.rank)}</div>
          <div class="mini-xp-track" aria-hidden="true">
            <div class="mini-xp-fill" style="width:${levelInfo.percent}%"></div>
          </div>
        </div>
      </button>

      <button type="button" class="sidebar-timetable-cta" data-open-timetable>
        <span class="actions" style="gap:8px">${icon("Clock", 16)} <span>Build Timetable</span></span>
        <span class="xs text-accent">${state.routine.length || "New"}</span>
      </button>

      <nav class="sidebar-nav" aria-label="Primary navigation">
        ${groupsHtml}
      </nav>

      <div class="sidebar-footer">
        ${
          ui.pwa?.installed
            ? `<div class="sidebar-motion-btn" style="cursor:default;opacity:0.9">
                <span class="actions" style="gap:6px">${icon("Check", 14)} Installed App</span>
                <span class="xs text-ok">PWA</span>
              </div>`
            : `<button type="button" class="install-cta-btn" data-install-app>
                <span class="actions" style="gap:6px">${icon("Download", 14)} Install App</span>
                <span class="xs text-accent">${ui.pwa?.canPromptNative ? "1-tap" : "How"}</span>
              </button>`
        }
        <button type="button" class="sidebar-motion-btn" data-toggle-ambient aria-pressed="${
          state.profile.ambientMotion !== false ? "true" : "false"
        }">
          <span class="actions" style="gap:6px">${icon("Sparkle", 14)} Forest motion</span>
          <span class="xs text-accent">${state.profile.ambientMotion !== false ? "On" : "Paused"}</span>
        </button>
        <div class="sidebar-clock-row">
          <span class="xs muted">Local time</span>
          <span class="xs tabular text-secondary" id="clockSidebar">--:--</span>
        </div>
        <button type="button" class="sidebar-privacy" data-nav="Profile" style="width:100%;text-align:start;cursor:pointer" title="Open Cloud Login & Sync settings">
          ${icon("Cloud", 14)}
          <span class="sync-dot ${dotClass}" aria-hidden="true"></span>
          <span>${
            ui.cloudUser
              ? `${esc(syncMessage)} · ${esc(ui.cloudUser.email || "Guest")}`
              : "Local mode · Tap to Sign in & Sync"
          }</span>
        </button>
      </div>
    `;
  }

  if (drawerBackdropEl) {
    drawerBackdropEl.classList.toggle("hidden", !mobileDrawerOpen);
    drawerBackdropEl.setAttribute("aria-hidden", mobileDrawerOpen ? "false" : "true");
  }

  if (menuBtnEl) {
    menuBtnEl.innerHTML = mobileDrawerOpen
      ? `<span class="mobile-cat-close">${icon("Close", 19)}</span>`
      : renderCatBrandMark();
    menuBtnEl.classList.toggle("is-open", mobileDrawerOpen);
    menuBtnEl.setAttribute("aria-expanded", mobileDrawerOpen ? "true" : "false");
    menuBtnEl.setAttribute("aria-label", mobileDrawerOpen ? "Close navigation menu" : "Open MY 2027 menu");
  }

  if (backBtnMobileEl) {
    const canGoBack = navHistory.length > 0 || page !== "Home";
    backBtnMobileEl.innerHTML = icon("Back", 19);
    backBtnMobileEl.disabled = !canGoBack;
  }

  if (mobileSyncMiniEl) {
    mobileSyncMiniEl.textContent = ui.cloudUser ? syncMessage : "Private & local";
  }

  // Mobile Bottom Bar (4 primary + More)
  const primaryPages = PAGES.filter((p) => p.primary);
  const secondaryPages = PAGES.filter((p) => !p.primary);
  const isSecondaryActive = secondaryPages.some((p) => p.id === page);

  if (bottomNavEl) {
    bottomNavEl.innerHTML =
      primaryPages
        .map(
          (p) => `
          <button type="button" class="${page === p.id && !moreMenuOpen ? "active" : ""}" data-nav="${
            p.id
          }" aria-current="${page === p.id ? "page" : "false"}">
            ${icon(p.id, 19)}
            <span>${esc(p.label)}</span>
          </button>`
        )
        .join("") +
      `<button type="button" class="${moreMenuOpen || isSecondaryActive ? "active" : ""}" data-toggle-more aria-expanded="${
        moreMenuOpen ? "true" : "false"
      }">
        ${icon("More", 19)}
        <span>More</span>
      </button>`;
  }

  if (moreSheetEl) {
    moreSheetEl.classList.toggle("hidden", !moreMenuOpen);
    moreSheetEl.setAttribute("aria-hidden", moreMenuOpen ? "false" : "true");
    moreSheetEl.innerHTML = moreMenuOpen
      ? `
      <div class="overlay-backdrop" data-close-more></div>
      <div class="sheet-panel" role="dialog" aria-modal="true" aria-label="More pages">
        <div class="sheet-handle" aria-hidden="true"></div>
        <div class="row" style="margin-bottom:14px">
          <h3 style="margin:0">More Rituals & Life</h3>
          <button type="button" class="btn small" data-close-more aria-label="Close menu">${icon("Close", 14)} Close</button>
        </div>
        <div class="sheet-grid">
          ${secondaryPages
            .map(
              (p) => `
              <button type="button" class="btn sheet-item ${page === p.id ? "primary" : ""}" data-nav="${p.id}">
                ${icon(p.id, 20)}
                <span>${esc(p.label)}</span>
              </button>`
            )
            .join("")}
        </div>
        ${
          !ui.pwa?.installed
            ? `<div style="margin-top:12px">
                <button type="button" class="install-cta-btn" data-install-app>
                  <span class="actions" style="gap:7px">${icon("Download", 15)} Install MY 2027 to Home Screen</span>
                  <span class="xs text-accent">PWA</span>
                </button>
              </div>`
            : ""
        }
      </div>`
      : "";
  }
}

export function renderConfirmModal(store, modalEl) {
  if (!modalEl) return;
  const modal = store.ui.confirmModal;
  if (!modal) {
    modalEl.classList.add("hidden");
    modalEl.setAttribute("aria-hidden", "true");
    modalEl.innerHTML = "";
    return;
  }
  modalEl.classList.remove("hidden");
  modalEl.setAttribute("aria-hidden", "false");
  modalEl.innerHTML = `
    <div class="overlay-backdrop" data-confirm-cancel></div>
    <div class="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirmTitle">
      <h2 id="confirmTitle" style="margin-bottom:8px">${esc(modal.title)}</h2>
      <p class="muted" style="margin-bottom:18px">${esc(modal.message)}</p>
      <div class="actions" style="justify-content:flex-end">
        <button type="button" class="btn" data-confirm-cancel>Cancel</button>
        <button type="button" class="btn ${modal.danger ? "danger" : "primary"}" data-confirm-ok>
          ${esc(modal.confirmLabel || "Confirm")}
        </button>
      </div>
    </div>
  `;
}

export function renderDueAlerts(store, containerEl) {
  if (!containerEl) return;
  const alerts = store.ui.dueAlerts || [];
  const notices = store.ui.liveNotices || [];
  if (!alerts.length && !notices.length) {
    containerEl.innerHTML = "";
    containerEl.classList.add("hidden");
    return;
  }
  containerEl.classList.remove("hidden");

  const dueHtml = alerts
    .map(
      (a) => `
      <div class="alert-banner" role="alert">
        <div class="actions" style="min-width:0;flex:1">
          ${icon("Reminders", 17)}
          <span><strong>Mina Reminder:</strong> ${esc(a.text)}</span>
        </div>
        <div class="actions">
          <button type="button" class="btn small" data-alert-snooze="${esc(a.id)}" data-minutes="15">+15m</button>
          <button type="button" class="btn small" data-alert-snooze="${esc(a.id)}" data-minutes="60">+1h</button>
          <button type="button" class="btn small primary" data-alert-done="${esc(a.id)}">Done</button>
          <button type="button" class="btn small" data-alert-dismiss="${esc(a.id)}" aria-label="Dismiss">${icon("Close", 14)}</button>
        </div>
      </div>`
    )
    .join("");

  const noticeHtml = notices
    .map(
      (n) => `
      <div class="alert-banner notice-live" role="status">
        <div style="min-width:0;flex:1">
          <div class="small" style="font-weight:700">${esc(n.title)}</div>
          <div class="xs text-secondary">${esc(n.body)}</div>
        </div>
        <div class="actions">
          ${
            n.actionLabel
              ? `<button type="button" class="btn small primary"
                  data-notice-action="${esc(n.actionType)}"
                  data-notice-target="${esc(n.target || n.targetId || "")}"
                  data-notice-key="${esc(n.key)}">${esc(n.actionLabel)}</button>`
              : ""
          }
          <button type="button" class="btn small ghost" data-notice-dismiss="${esc(n.key)}" aria-label="Dismiss notification">${icon(
            "Close",
            14
          )}</button>
        </div>
      </div>`
    )
    .join("");

  containerEl.innerHTML = dueHtml + noticeHtml;
}

export function showToast(toastStackEl, message, options = {}) {
  if (!toastStackEl || !message) return;
  const opts = typeof options === "string" ? { tone: options } : options;
  const { tone = "info", actionLabel = "", onAction = null } = opts;

  const node = document.createElement("div");
  node.className = `toast ${tone === "error" ? "toast-error" : ""}`;

  const textSpan = document.createElement("span");
  textSpan.textContent = message;
  node.append(textSpan);

  const dismiss = () => {
    node.classList.add("toast-out");
    setTimeout(() => node.remove(), 200);
  };

  if (actionLabel && typeof onAction === "function") {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "toast-action";
    btn.textContent = actionLabel;
    btn.addEventListener("click", () => {
      onAction();
      dismiss();
    });
    node.append(btn);
  }

  toastStackEl.append(node);
  setTimeout(dismiss, actionLabel ? 4800 : 2500);
}
