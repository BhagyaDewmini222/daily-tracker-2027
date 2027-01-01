/**
 * Spooky Branch Borders System (implements `.agents/skills/spooky-branch-borders/SKILL.md`).
 * - Shared inline SVG `<defs>` sprite sheet (zero path duplication, Retina-sharp).
 * - Decorates cards, modals, sheets, popovers, calendar grid, carryover bar, AND buttons
 *   with gnarled curly dark-fantasy tree branches (`#090412` + `#8B5CF6` rim + crescents).
 * - Strictly `pointer-events: none` and `aria-hidden="true"` so clicks/focus pass cleanly through.
 */

const DEFS_ID = "spookyBranchDefs";

export function ensureBranchSvgDefs() {
  if (typeof document === "undefined") return;
  if (document.getElementById(DEFS_ID)) return;

  const holder = document.createElement("div");
  holder.style.position = "absolute";
  holder.style.width = "0";
  holder.style.height = "0";
  holder.style.overflow = "hidden";
  holder.setAttribute("aria-hidden", "true");
  holder.innerHTML = `
    <svg id="${DEFS_ID}" xmlns="http://www.w3.org/2000/svg" width="0" height="0">
      <defs>
        <!-- Main Card Gnarled Curly Tree Branch Corner -->
        <g id="spooky-branch-corner">
          <path
            d="M0 0 H134 C112 5 96 12 82 22 C73 29 64 26 66 17 C68 10 76 11 75 16.5 C74 20 69 19 70 15.5 M82 22 C65 18 49 27 39 42 C32 52 22 49 24.5 40 C27 33 34 35 31.5 40.5 M39 42 C24 56 15 78 11 106 C9 119 4 129 0 138 Z"
            fill="#090412"
            stroke="#8B5CF6"
            stroke-width="1.35"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <path
            d="M92 7 C104 12 114 9 118 4 M10 86 C15 96 11 108 5 114 M46 13 C52 21 60 22 64 16"
            fill="none"
            stroke="#9333EA"
            stroke-width="1.15"
            stroke-linecap="round"
          />
          <path
            d="M21 15 C15.5 20.5 15.5 29.5 21 35 C13.5 33.2 9.5 24 13.2 17 C15.2 13.4 18.2 13.2 21 15 Z"
            fill="#C084FC"
            opacity="0.88"
          />
          <circle cx="29" cy="14" r="1.4" fill="#FBBF24" opacity="0.85"/>
        </g>

        <!-- Highlighted Gold-Crescent Variant for Hero, Timetable Spotlight & Time Picker -->
        <g id="spooky-branch-corner-gold">
          <path
            d="M0 0 H136 C114 5 96 12 82 22 C73 29 64 26 66 17 C68 10 76 11 75 16.5 M82 22 C65 18 49 27 39 42 C32 52 22 49 24.5 40 C27 33 34 35 31.5 40.5 M39 42 C24 56 15 78 11 106 C9 119 4 129 0 138 Z"
            fill="#090412"
            stroke="#C084FC"
            stroke-width="1.45"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <path
            d="M90 7 C104 13 114 9 119 4 M10 86 C15 96 11 108 5 114"
            fill="none"
            stroke="#E879F9"
            stroke-width="1.2"
            stroke-linecap="round"
          />
          <path
            d="M21 15 C15.5 20.5 15.5 29.5 21 35 C13.5 33.2 9.5 24 13.2 17 C15.2 13.4 18.2 13.2 21 15 Z"
            fill="#FBBF24"
            opacity="0.92"
          />
          <circle cx="30" cy="14" r="1.6" fill="#E879F9"/>
        </g>

        <!-- Thin Horizontal Twisting Edge Vine -->
        <g id="spooky-branch-vine-h">
          <path
            d="M0 4 C28 1 48 9 78 4 C108 -1 136 9 166 4 C194 0 218 8 240 4"
            fill="none"
            stroke="#7C3AED"
            stroke-opacity="0.62"
            stroke-width="1.2"
            stroke-linecap="round"
          />
          <path
            d="M66 5 C71 10 77 10 78 6 M160 5 C166 10 172 9 172 5"
            fill="none"
            stroke="#C084FC"
            stroke-opacity="0.65"
            stroke-width="1"
            stroke-linecap="round"
          />
        </g>

        <!-- Compact Gnarled Curly Twig Corner for Buttons, Calendar & Small Panels -->
        <g id="spooky-btn-twig">
          <path
            d="M0 0 H36 C28 3 22 7 17 12 C14 15 10 14 11 10.5 C12 8 15 8.5 14 10.5 M17 12 C10 14 6 19 3 28 L0 30 Z"
            fill="#090412"
            stroke="#A855F7"
            stroke-width="1.1"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <circle cx="8" cy="7" r="1.2" fill="#E879F9" opacity="0.9"/>
        </g>
      </defs>
    </svg>
  `;
  document.body.prepend(holder);
}

function createCardOverlay(isSpotlight = false) {
  const ref = isSpotlight ? "#spooky-branch-corner-gold" : "#spooky-branch-corner";
  const div = document.createElement("div");
  div.className = "branch-border-overlay";
  div.setAttribute("aria-hidden", "true");
  div.innerHTML = `
    <svg class="branch-corner top-left" viewBox="0 0 140 140" fill="none"><use href="${ref}"/></svg>
    <svg class="branch-corner top-right" viewBox="0 0 140 140" fill="none"><use href="${ref}"/></svg>
    <svg class="branch-corner bottom-left" viewBox="0 0 140 140" fill="none"><use href="${ref}"/></svg>
    <svg class="branch-corner bottom-right" viewBox="0 0 140 140" fill="none"><use href="${ref}"/></svg>
    <svg class="branch-edge edge-top" viewBox="0 0 240 14" preserveAspectRatio="none" fill="none"><use href="#spooky-branch-vine-h"/></svg>
    <svg class="branch-edge edge-bottom" viewBox="0 0 240 14" preserveAspectRatio="none" fill="none"><use href="#spooky-branch-vine-h"/></svg>
  `;
  return div;
}

function createMiniTwigOverlay() {
  const span = document.createElement("span");
  span.className = "btn-branch-overlay";
  span.setAttribute("aria-hidden", "true");
  span.innerHTML = `
    <svg class="btn-branch-corner tl" viewBox="0 0 40 32" fill="none"><use href="#spooky-btn-twig"/></svg>
    <svg class="btn-branch-corner br" viewBox="0 0 40 32" fill="none"><use href="#spooky-btn-twig"/></svg>
  `;
  return span;
}

const CARD_SELECTOR =
  ".card, .tp-dialog, .confirm-dialog, .sheet-panel, .spirit-popover, .carryover-bar, .calendar-grid-frame";
const MINI_BRANCH_SELECTOR_FULL =
  ".btn:not(.ghost):not(.small), .btn.primary, .time-trigger-btn, .sidebar-timetable-cta, .install-cta-btn, .sidebar-profile-card, .inner-tile, .habit-tile, .timeline-item, .journal-item, .cal-day.selected, .cal-day.today, .affirmation-box, .alert-banner";
// On budget/lite phones, keep full branch overlays on all Cards/Calendar/Modals + primary buttons,
// while skipping extra SVG DOM nodes inside repetitive dense list rows to save RAM & layout time!
const MINI_BRANCH_SELECTOR_LITE =
  ".btn.primary, .time-trigger-btn, .sidebar-timetable-cta, .install-cta-btn, .cal-day.selected, .cal-day.today, .alert-banner";

export function decorateSpookyBranches(root = document) {
  if (typeof document === "undefined" || !root) return;
  ensureBranchSvgDefs();

  const isLite = document.documentElement?.dataset?.perf === "lite";
  const cards = root.querySelectorAll ? root.querySelectorAll(CARD_SELECTOR) : [];
  for (const el of cards) {
    if (el.querySelector(":scope > .branch-border-overlay")) continue;
    const isSpotlight =
      el.classList.contains("timetable-spotlight") ||
      el.classList.contains("hero-card") ||
      el.classList.contains("tp-dialog");
    el.prepend(createCardOverlay(isSpotlight));
  }

  const miniSel = isLite ? MINI_BRANCH_SELECTOR_LITE : MINI_BRANCH_SELECTOR_FULL;
  const minis = root.querySelectorAll ? root.querySelectorAll(miniSel) : [];
  for (const el of minis) {
    if (el.querySelector(":scope > .btn-branch-overlay")) continue;
    el.classList.add("has-branch-frame");
    el.prepend(createMiniTwigOverlay());
  }
}
