/**
 * Rebuilt Zero-Flicker, Pointer-Draggable, Motioned Witch-Cat Arcane Time Picker.
 * Fixes ALL previous bugs:
 * - Mounts modal DOM ONCE on open() and patches only changed properties (zero re-animation flash!)
 * - Continuous 360° touch & mouse drag on the 240px SVG Clock Dial (`setPointerCapture`)
 * - Shortest-path cumulative hand rotation (crossing 12 o'clock never spins backward!)
 * - Smooth glowing arc trail + auto-transition from Hour -> Minute on release
 * - Draggable fine-tune minute scrubber + quick presets + full keyboard accessibility
 */

import { addDays, formatShortDate, isValidDateKey, todayKey } from "../utils/date.js";
import { esc } from "../utils/format.js";
import { decorateSpookyBranches } from "./branchBorders.js";
import { icon } from "./icons.js";

/* -------------------------------------------------------------------------- */
/*  Pure Math, Parsing & Formatting Helpers (100% Unit-Testable)              */
/* -------------------------------------------------------------------------- */

export function pad2(n) {
  return String(n).padStart(2, "0");
}

export function to24Hour(hour12, period) {
  const h = (Number(hour12) || 12) % 12;
  return period === "PM" ? h + 12 : h;
}

export function from24Hour(hour24) {
  const h = ((Number(hour24) % 24) + 24) % 24;
  return {
    hour12: h % 12 === 0 ? 12 : h % 12,
    period: h >= 12 ? "PM" : "AM",
  };
}

export function formatTime12(hour12, minute, period) {
  const h = pad2(Math.min(12, Math.max(1, Number(hour12) || 12)));
  const m = pad2(Math.min(59, Math.max(0, Number(minute) || 0)));
  const p = period === "PM" ? "PM" : "AM";
  return `${h}:${m} ${p}`;
}

export function formatTimeRange(start, end) {
  if (!end) return formatTime12(start.hour12, start.minute, start.period);
  const sTime = `${pad2(start.hour12)}:${pad2(start.minute)}`;
  const eTime = `${pad2(end.hour12)}:${pad2(end.minute)}`;
  if (start.period === end.period) {
    return `${sTime}–${eTime} ${end.period}`;
  }
  return `${sTime} ${start.period}–${eTime} ${end.period}`;
}

/**
 * Computes shortest-path cumulative rotation angle so crossing 12 o'clock never spins backward.
 */
export function shortestAngle(currentDeg, targetMod360) {
  const curMod = ((currentDeg % 360) + 360) % 360;
  let delta = ((targetMod360 - curMod + 540) % 360) - 180;
  if (delta === -180) delta = 180;
  return currentDeg + delta;
}

/**
 * Converts a pointer offset (dx, dy) from dial center into angle [0, 360) and snapped hour or minute.
 */
export function pointerOffsetToDial(dx, dy, step = "hour") {
  let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  if (deg < 0) deg += 360;
  deg = deg % 360;

  if (step === "hour") {
    const idx = Math.round(deg / 30) % 12;
    return { deg, value: idx === 0 ? 12 : idx, snappedDeg: idx * 30 };
  }
  const min = Math.round(deg / 6) % 60;
  return { deg, value: min, snappedDeg: min * 6 };
}

export function parseTimeString(raw) {
  const fallback = {
    start: { hour12: 8, minute: 0, period: "AM" },
    hasEnd: false,
    end: { hour12: 9, minute: 0, period: "AM" },
  };
  if (typeof raw !== "string" || !raw.trim()) return fallback;

  const str = raw.trim().toUpperCase();
  const matches = [...str.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/g)];
  if (!matches.length) return fallback;

  const parseMatch = (m, inheritedPeriod) => {
    let h = Number(m[1]);
    const min = Math.min(59, Math.max(0, Number(m[2] || 0)));
    const p = m[3] || inheritedPeriod || null;
    if (h >= 0 && h <= 23 && !p) {
      const conv = from24Hour(h);
      return { hour12: conv.hour12, minute: min, period: conv.period };
    }
    if (h === 0) h = 12;
    if (h > 12) {
      const conv = from24Hour(h);
      return { hour12: conv.hour12, minute: min, period: conv.period };
    }
    return { hour12: h, minute: min, period: p === "PM" ? "PM" : "AM" };
  };

  if (matches.length >= 2 && /[–—-]/.test(str)) {
    const endPeriodHint = matches[1][3] || matches[0][3] || "AM";
    const start = parseMatch(matches[0], matches[0][3] || endPeriodHint);
    const end = parseMatch(matches[1], endPeriodHint);
    return { start, hasEnd: true, end };
  }

  const start = parseMatch(matches[0], matches[0][3] || "AM");
  const next24 = (to24Hour(start.hour12, start.period) + 1) % 24;
  const endConv = from24Hour(next24);
  return {
    start,
    hasEnd: false,
    end: { hour12: endConv.hour12, minute: start.minute, period: endConv.period },
  };
}

export function fromDatetimeLocal(val, fallbackDate = todayKey()) {
  if (typeof val === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(val)) {
    const [datePart, timePart] = val.split("T");
    const [h24, min] = timePart.split(":").map(Number);
    const conv = from24Hour(h24);
    return {
      dateKey: isValidDateKey(datePart) ? datePart : fallbackDate,
      hour12: conv.hour12,
      minute: Math.min(59, Math.max(0, min || 0)),
      period: conv.period,
    };
  }
  const d = new Date(Date.now() + 60 * 60 * 1000);
  const conv = from24Hour(d.getHours());
  return {
    dateKey: fallbackDate,
    hour12: conv.hour12,
    minute: Math.floor(d.getMinutes() / 5) * 5,
    period: conv.period,
  };
}

export function toDatetimeLocal(dateKey, hour12, minute, period) {
  const h24 = to24Hour(hour12, period);
  return `${dateKey}T${pad2(h24)}:${pad2(minute)}`;
}

export function getTimeAura(hour12, period) {
  const h24 = to24Hour(hour12, period);
  if (h24 >= 5 && h24 < 8) return { label: "Dawn Mist", cls: "aura-dawn", ico: "Sun" };
  if (h24 >= 8 && h24 < 12) return { label: "Morning Light", cls: "aura-day", ico: "Sun" };
  if (h24 >= 12 && h24 < 17) return { label: "High Sun", cls: "aura-day", ico: "Sun" };
  if (h24 >= 17 && h24 < 20) return { label: "Twilight Hour", cls: "aura-twilight", ico: "Moon" };
  return { label: "Witching Night", cls: "aura-night", ico: "Moon" };
}

/* -------------------------------------------------------------------------- */
/*  Persistent-DOM Draggable Arcane Time Picker Controller                    */
/* -------------------------------------------------------------------------- */

const TIMETABLE_PRESETS = [
  { label: "5:30 AM", h: 5, m: 30, p: "AM" },
  { label: "7:30 AM", h: 7, m: 30, p: "AM" },
  { label: "10:00 AM", h: 10, m: 0, p: "AM" },
  { label: "12:00 PM", h: 12, m: 0, p: "PM" },
  { label: "3:00 PM", h: 3, m: 0, p: "PM" },
  { label: "6:30 PM", h: 6, m: 30, p: "PM" },
  { label: "9:00 PM", h: 9, m: 0, p: "PM" },
];

const DIAL_SIZE = 236;
const DIAL_CENTER = DIAL_SIZE / 2;
const DIAL_RING_R = 88;
const ARC_CIRC = 2 * Math.PI * 102;

export class ArcaneTimePicker {
  constructor(modalEl) {
    this.modalEl = modalEl;
    this.state = null;
    this.visualAngle = 0;
    this.draggingDial = false;
    this.draggingScrubber = false;
    this.scrubberLastX = 0;
    this.previousFocus = null;
    this.refs = {};
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
  }

  isOpen() {
    return Boolean(this.state);
  }

  currentSlot() {
    if (!this.state) return null;
    return this.state.activeTarget === "end" ? this.state.end : this.state.start;
  }

  open({
    mode = "timetable",
    title = "Choose ritual time",
    initialValue = "",
    onConfirm = () => {},
  }) {
    if (!this.modalEl) return;
    this.previousFocus = document.activeElement;
    const today = todayKey();

    if (mode === "datetime") {
      const parsed = fromDatetimeLocal(initialValue, today);
      this.state = {
        mode: "datetime",
        title,
        dateKey: parsed.dateKey,
        start: { hour12: parsed.hour12, minute: parsed.minute, period: parsed.period },
        hasEnd: false,
        end: { hour12: parsed.hour12, minute: parsed.minute, period: parsed.period },
        activeTarget: "start",
        step: "hour",
        onConfirm,
      };
    } else {
      const parsed = parseTimeString(initialValue);
      this.state = {
        mode: "timetable",
        title,
        dateKey: today,
        start: parsed.start,
        hasEnd: parsed.hasEnd,
        end: parsed.end,
        activeTarget: "start",
        step: "hour",
        onConfirm,
      };
    }

    const slot = this.currentSlot();
    this.visualAngle = (slot.hour12 % 12) * 30;
    document.addEventListener("keydown", this.onKeyDownBound);
    document.body.classList.add("scroll-locked");

    // Mount DOM ONCE — zero innerHTML wipes while open!
    this.mountDom();
    this.syncDom({ animateHand: false });
    this.refs.closeBtn?.focus();
  }

  close() {
    if (!this.state || !this.modalEl) return;
    this.state = null;
    this.draggingDial = false;
    this.draggingScrubber = false;
    document.removeEventListener("keydown", this.onKeyDownBound);
    this.modalEl.classList.add("hidden");
    this.modalEl.setAttribute("aria-hidden", "true");
    this.modalEl.innerHTML = "";
    this.refs = {};
    document.body.classList.remove("scroll-locked");
    if (this.previousFocus && typeof this.previousFocus.focus === "function") {
      this.previousFocus.focus();
    }
    this.previousFocus = null;
  }

  confirm() {
    if (!this.state) return;
    const st = this.state;
    const cb = st.onConfirm;
    const formatted =
      st.mode === "datetime"
        ? toDatetimeLocal(st.dateKey, st.start.hour12, st.start.minute, st.start.period)
        : st.hasEnd
        ? formatTimeRange(st.start, st.end)
        : formatTimeRange(st.start, null);
    this.close();
    cb(formatted);
  }

  handleKeyDown(e) {
    if (!this.state) return;
    if (e.key === "Escape") {
      e.preventDefault();
      this.close();
      return;
    }
    if (e.key === "Enter" && document.activeElement?.tagName !== "BUTTON") {
      e.preventDefault();
      this.confirm();
      return;
    }
    if (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "ArrowRight") {
      if (document.activeElement?.tagName === "INPUT") return;
      e.preventDefault();
      const slot = this.currentSlot();
      const delta = e.key === "ArrowUp" || e.key === "ArrowRight" ? 1 : -1;
      if (this.state.step === "hour") {
        slot.hour12 = ((slot.hour12 - 1 + delta + 12) % 12) + 1;
      } else {
        slot.minute = (slot.minute + delta + 60) % 60;
      }
      this.syncDom({ animateHand: true });
    }
  }

  mountDom() {
    const st = this.state;
    const today = todayKey();
    const tomorrow = addDays(today, 1);
    const plus2 = addDays(today, 2);

    const nodesHtml = Array.from({ length: 12 }, (_, idx) => {
      const rad = ((idx * 30 - 90) * Math.PI) / 180;
      const x = DIAL_CENTER + Math.cos(rad) * DIAL_RING_R;
      const y = DIAL_CENTER + Math.sin(rad) * DIAL_RING_R;
      return `<button type="button" class="tp-node tabular" style="left:${x.toFixed(1)}px;top:${y.toFixed(
        1
      )}px" data-tp-idx="${idx}"></button>`;
    }).join("");

    this.modalEl.classList.remove("hidden");
    this.modalEl.setAttribute("aria-hidden", "false");
    this.modalEl.innerHTML = `
      <div class="overlay-backdrop" data-tp-close></div>
      <div class="tp-dialog" id="tpDialog" role="dialog" aria-modal="true" aria-labelledby="tpTitle">
        <div class="tp-header">
          <div>
            <div class="tp-aura-tag" id="tpAuraTag"></div>
            <h2 id="tpTitle" class="card-title" style="margin-top:3px">${esc(st.title)}</h2>
          </div>
          <button type="button" class="icon-btn" id="tpCloseBtn" data-tp-close aria-label="Close time picker">${icon(
            "Close",
            16
          )}</button>
        </div>

        ${
          st.mode === "datetime"
            ? `
            <div class="tp-date-bar">
              <div class="actions" style="gap:6px">
                <button type="button" class="btn small" data-tp-date="${today}">Today</button>
                <button type="button" class="btn small" data-tp-date="${tomorrow}">Tomorrow</button>
                <button type="button" class="btn small" data-tp-date="${plus2}">+2 days</button>
              </div>
              <input type="date" id="tpCustomDate" class="field" style="width:auto;min-height:36px;padding:5px 10px" aria-label="Choose date">
            </div>`
            : `
            <div class="tp-range-bar">
              <div class="actions" style="gap:6px">
                <button type="button" class="btn small" id="tpStartBtn" data-tp-target="start"></button>
                <button type="button" class="btn small hidden" id="tpEndBtn" data-tp-target="end"></button>
              </div>
              <button type="button" class="link-btn xs" id="tpToggleEndBtn"></button>
            </div>`
        }

        <!-- Interactive Digital Readout -->
        <div class="tp-readout-row">
          <div class="tp-digits">
            <button type="button" class="tp-digit-btn tabular" id="tpHourDigit" data-tp-step="hour" aria-label="Select hour"></button>
            <span class="tp-colon" aria-hidden="true">:</span>
            <button type="button" class="tp-digit-btn tabular" id="tpMinDigit" data-tp-step="minute" aria-label="Select minute"></button>
          </div>
          <div class="tp-ampm" role="group" aria-label="AM or PM">
            <button type="button" class="tp-period-btn" id="tpAmBtn" data-tp-period="AM">AM</button>
            <button type="button" class="tp-period-btn" id="tpPmBtn" data-tp-period="PM">PM</button>
          </div>
        </div>

        <!-- Continuous Pointer-Draggable 360° Arcane Clock Dial -->
        <div class="tp-dial-shell" id="tpDialShell" role="slider" aria-label="Drag around the arcane clock dial to select time">
          <svg class="tp-dial-svg" width="${DIAL_SIZE}" height="${DIAL_SIZE}" viewBox="0 0 ${DIAL_SIZE} ${DIAL_SIZE}" aria-hidden="true">
            <defs>
              <radialGradient id="tpGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="#5b21b6" stop-opacity="0.38"/>
                <stop offset="100%" stop-color="#0a0516" stop-opacity="0.96"/>
              </radialGradient>
              <linearGradient id="tpArcGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#c084fc"/>
                <stop offset="100%" stop-color="#e879f9"/>
              </linearGradient>
            </defs>
            <circle cx="${DIAL_CENTER}" cy="${DIAL_CENTER}" r="112" fill="url(#tpGlow)" stroke="#5b21b6" stroke-opacity="0.65" stroke-width="1.5"/>
            <circle cx="${DIAL_CENTER}" cy="${DIAL_CENTER}" r="102" fill="none" stroke="#2d1a52" stroke-width="4"/>
            <!-- Animated Glowing Arc Trail -->
            <circle id="tpArcTrail" cx="${DIAL_CENTER}" cy="${DIAL_CENTER}" r="102" fill="none"
              stroke="url(#tpArcGrad)" stroke-width="4" stroke-linecap="round"
              stroke-dasharray="${ARC_CIRC.toFixed(1)}" stroke-dashoffset="${ARC_CIRC.toFixed(1)}"
              transform="rotate(-90 ${DIAL_CENTER} ${DIAL_CENTER})"/>
            <circle cx="${DIAL_CENTER}" cy="${DIAL_CENTER}" r="60" fill="none" stroke="#a855f7" stroke-opacity="0.2" stroke-dasharray="3 5"/>
            <!-- Sweeping Animated Arcane Hand -->
            <g class="tp-hand-group" id="tpHandGroup">
              <line x1="${DIAL_CENTER}" y1="${DIAL_CENTER}" x2="${DIAL_CENTER}" y2="34" stroke="#d8b4fe" stroke-width="2.6" stroke-linecap="round"/>
              <circle cx="${DIAL_CENTER}" cy="30" r="17" fill="#7c3aed" fill-opacity="0.36" stroke="#e879f9" stroke-width="1.7"/>
              <circle cx="${DIAL_CENTER}" cy="30" r="3.5" fill="#fbbf24"/>
            </g>
            <circle cx="${DIAL_CENTER}" cy="${DIAL_CENTER}" r="5.5" fill="#fbbf24"/>
          </svg>
          <div class="tp-nodes-layer" id="tpNodesLayer">${nodesHtml}</div>
          <div class="tp-drag-hint xs muted" id="tpDragHint">Drag dial</div>
        </div>

        <!-- Draggable Fine-Tune Minute Scrubber Track -->
        <div class="tp-scrubber" id="tpScrubber" aria-label="Drag horizontally to fine-tune minutes">
          <span class="xs muted">◀ Drag to scrub minutes ▶</span>
        </div>

        <!-- Fine Minute Steppers -->
        <div class="row" style="justify-content:center;gap:6px;margin-top:8px">
          <button type="button" class="btn small" data-tp-nudge="-15">-15m</button>
          <button type="button" class="btn small" data-tp-nudge="-5">-5m</button>
          <button type="button" class="btn small" data-tp-nudge="-1">-1m</button>
          <button type="button" class="btn small" data-tp-nudge="1">+1m</button>
          <button type="button" class="btn small" data-tp-nudge="5">+5m</button>
        </div>

        <!-- Quick Presets -->
        <div class="tp-presets">
          ${
            st.mode === "datetime"
              ? `
              <button type="button" class="tp-chip" data-tp-rel-min="15">In 15m</button>
              <button type="button" class="tp-chip" data-tp-rel-min="60">In 1 hr</button>
              <button type="button" class="tp-chip" data-tp-rel-min="180">In 3 hrs</button>
              <button type="button" class="tp-chip" data-tp-preset="8|0|PM|today">Tonight 8 PM</button>
              <button type="button" class="tp-chip" data-tp-preset="8|0|AM|tomorrow">Tomorrow 8 AM</button>`
              : TIMETABLE_PRESETS.map(
                  (p) =>
                    `<button type="button" class="tp-chip tabular" data-tp-preset="${p.h}|${p.m}|${p.p}|keep">${p.label}</button>`
                ).join("")
          }
        </div>

        <div class="tp-footer">
          <span class="xs muted tabular" id="tpPreviewText"></span>
          <div class="actions">
            <button type="button" class="btn small" data-tp-close>Cancel</button>
            <button type="button" class="btn small primary" id="tpConfirmBtn">${icon("Check", 14)} Set time</button>
          </div>
        </div>
      </div>
    `;

    // Apply Spooky Branch Borders ONCE onto the modal & buttons
    decorateSpookyBranches(this.modalEl);

    // Cache DOM refs for zero-flicker 60fps updates
    this.refs = {
      dialog: this.modalEl.querySelector("#tpDialog"),
      auraTag: this.modalEl.querySelector("#tpAuraTag"),
      closeBtn: this.modalEl.querySelector("#tpCloseBtn"),
      startBtn: this.modalEl.querySelector("#tpStartBtn"),
      endBtn: this.modalEl.querySelector("#tpEndBtn"),
      toggleEndBtn: this.modalEl.querySelector("#tpToggleEndBtn"),
      customDate: this.modalEl.querySelector("#tpCustomDate"),
      dateBtns: [...this.modalEl.querySelectorAll("[data-tp-date]")],
      hourDigit: this.modalEl.querySelector("#tpHourDigit"),
      minDigit: this.modalEl.querySelector("#tpMinDigit"),
      amBtn: this.modalEl.querySelector("#tpAmBtn"),
      pmBtn: this.modalEl.querySelector("#tpPmBtn"),
      dialShell: this.modalEl.querySelector("#tpDialShell"),
      handGroup: this.modalEl.querySelector("#tpHandGroup"),
      arcTrail: this.modalEl.querySelector("#tpArcTrail"),
      nodesLayer: this.modalEl.querySelector("#tpNodesLayer"),
      nodes: [...this.modalEl.querySelectorAll(".tp-node")],
      dragHint: this.modalEl.querySelector("#tpDragHint"),
      scrubber: this.modalEl.querySelector("#tpScrubber"),
      previewText: this.modalEl.querySelector("#tpPreviewText"),
    };

    this.bindDomEvents();
  }

  bindDomEvents() {
    const st = this.state;
    const today = todayKey();
    const tomorrow = addDays(today, 1);

    this.modalEl.querySelectorAll("[data-tp-close]").forEach((el) => {
      el.addEventListener("click", () => this.close());
    });
    this.modalEl.querySelector("#tpConfirmBtn")?.addEventListener("click", () => this.confirm());

    this.refs.hourDigit?.addEventListener("click", () => {
      st.step = "hour";
      this.syncDom({ animateHand: true });
    });
    this.refs.minDigit?.addEventListener("click", () => {
      st.step = "minute";
      this.syncDom({ animateHand: true });
    });

    this.refs.amBtn?.addEventListener("click", () => {
      this.currentSlot().period = "AM";
      this.syncDom({ animateHand: true });
    });
    this.refs.pmBtn?.addEventListener("click", () => {
      this.currentSlot().period = "PM";
      this.syncDom({ animateHand: true });
    });

    // Range start / end buttons
    this.refs.startBtn?.addEventListener("click", () => {
      st.activeTarget = "start";
      st.step = "hour";
      this.syncDom({ animateHand: true });
    });
    this.refs.endBtn?.addEventListener("click", () => {
      st.activeTarget = "end";
      st.step = "hour";
      this.syncDom({ animateHand: true });
    });
    this.refs.toggleEndBtn?.addEventListener("click", () => {
      st.hasEnd = !st.hasEnd;
      if (st.hasEnd) {
        const endH24 = (to24Hour(st.start.hour12, st.start.period) + 1) % 24;
        const conv = from24Hour(endH24);
        st.end = { hour12: conv.hour12, minute: st.start.minute, period: conv.period };
        st.activeTarget = "end";
      } else {
        st.activeTarget = "start";
      }
      st.step = "hour";
      this.syncDom({ animateHand: true });
    });

    // Date quick buttons
    this.refs.dateBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        st.dateKey = btn.dataset.tpDate;
        this.syncDom({ animateHand: false });
      });
    });
    this.refs.customDate?.addEventListener("change", (e) => {
      if (isValidDateKey(e.target.value)) {
        st.dateKey = e.target.value;
        this.syncDom({ animateHand: false });
      }
    });

    // Continuous 360° Pointer-Draggable Dial (Touch + Mouse!)
    const applyDialPointer = (clientX, clientY, liveContinuous) => {
      const rect = this.refs.dialShell.getBoundingClientRect();
      const dx = clientX - (rect.left + rect.width / 2);
      const dy = clientY - (rect.top + rect.height / 2);
      const res = pointerOffsetToDial(dx, dy, st.step);
      const slot = this.currentSlot();
      if (st.step === "hour") {
        slot.hour12 = res.value;
      } else {
        slot.minute = res.value;
      }
      const targetDeg = liveContinuous ? res.deg : res.snappedDeg;
      this.visualAngle = shortestAngle(this.visualAngle, targetDeg);
      this.syncDom({ animateHand: !liveContinuous, overrideAngle: this.visualAngle });
    };

    this.refs.dialShell?.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.draggingDial = true;
      this.refs.dialShell.classList.add("dragging");
      this.refs.dialShell.setPointerCapture?.(e.pointerId);
      applyDialPointer(e.clientX, e.clientY, true);
    });

    this.refs.dialShell?.addEventListener("pointermove", (e) => {
      if (!this.draggingDial) return;
      applyDialPointer(e.clientX, e.clientY, true);
    });

    const finishDialDrag = (e) => {
      if (!this.draggingDial) return;
      this.draggingDial = false;
      this.refs.dialShell.classList.remove("dragging");
      applyDialPointer(e.clientX, e.clientY, false);
      // Smoothly advance Hour -> Minute after choosing an hour!
      if (st.step === "hour") {
        setTimeout(() => {
          if (!this.state || this.draggingDial) return;
          st.step = "minute";
          this.syncDom({ animateHand: true });
        }, 160);
      }
    };

    this.refs.dialShell?.addEventListener("pointerup", finishDialDrag);
    this.refs.dialShell?.addEventListener("pointercancel", () => {
      this.draggingDial = false;
      this.refs.dialShell?.classList.remove("dragging");
    });

    // Horizontal Draggable Minute Scrubber
    this.refs.scrubber?.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.draggingScrubber = true;
      this.scrubberLastX = e.clientX;
      this.refs.scrubber.classList.add("dragging");
      this.refs.scrubber.setPointerCapture?.(e.pointerId);
    });
    this.refs.scrubber?.addEventListener("pointermove", (e) => {
      if (!this.draggingScrubber) return;
      const dx = e.clientX - this.scrubberLastX;
      if (Math.abs(dx) >= 7) {
        const steps = Math.trunc(dx / 7);
        this.scrubberLastX += steps * 7;
        this.nudgeMinutes(steps, false);
      }
    });
    const endScrub = () => {
      this.draggingScrubber = false;
      this.refs.scrubber?.classList.remove("dragging");
    };
    this.refs.scrubber?.addEventListener("pointerup", endScrub);
    this.refs.scrubber?.addEventListener("pointercancel", endScrub);

    // Fine steppers & quick presets
    this.modalEl.querySelectorAll("[data-tp-nudge]").forEach((btn) => {
      btn.addEventListener("click", () => this.nudgeMinutes(Number(btn.dataset.tpNudge), true));
    });

    this.modalEl.querySelectorAll("[data-tp-rel-min]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mins = Number(btn.dataset.tpRelMin);
        const dt = new Date(Date.now() + mins * 60 * 1000);
        const conv = from24Hour(dt.getHours());
        st.dateKey = `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
        st.start = { hour12: conv.hour12, minute: dt.getMinutes(), period: conv.period };
        this.syncDom({ animateHand: true });
      });
    });

    this.modalEl.querySelectorAll("[data-tp-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [h, m, p, dMode] = btn.dataset.tpPreset.split("|");
        const slot = this.currentSlot();
        slot.hour12 = Number(h);
        slot.minute = Number(m);
        slot.period = p;
        if (dMode === "today") st.dateKey = today;
        else if (dMode === "tomorrow") st.dateKey = tomorrow;
        this.syncDom({ animateHand: true });
      });
    });
  }

  nudgeMinutes(delta, animateHand = true) {
    const slot = this.currentSlot();
    if (!slot) return;
    let total = to24Hour(slot.hour12, slot.period) * 60 + slot.minute + delta;
    total = ((total % 1440) + 1440) % 1440;
    const conv = from24Hour(Math.floor(total / 60));
    slot.hour12 = conv.hour12;
    slot.period = conv.period;
    slot.minute = total % 60;
    this.syncDom({ animateHand });
  }

  syncDom({ animateHand = true, overrideAngle = null } = {}) {
    if (!this.state || !this.refs.dialog) return;
    const st = this.state;
    const slot = this.currentSlot();
    const aura = getTimeAura(slot.hour12, slot.period);

    // Aura header class
    this.refs.dialog.classList.remove("aura-dawn", "aura-day", "aura-twilight", "aura-night");
    this.refs.dialog.classList.add(aura.cls);
    if (this.refs.auraTag) {
      this.refs.auraTag.innerHTML = `${icon(aura.ico, 13)} ${esc(aura.label)}`;
    }

    // Readout digits + active step
    if (this.refs.hourDigit) {
      this.refs.hourDigit.textContent = pad2(slot.hour12);
      this.refs.hourDigit.classList.toggle("active", st.step === "hour");
    }
    if (this.refs.minDigit) {
      this.refs.minDigit.textContent = pad2(slot.minute);
      this.refs.minDigit.classList.toggle("active", st.step === "minute");
    }
    this.refs.amBtn?.classList.toggle("active", slot.period === "AM");
    this.refs.pmBtn?.classList.toggle("active", slot.period === "PM");

    // Range / Date bars
    if (st.mode === "timetable") {
      if (this.refs.startBtn) {
        this.refs.startBtn.innerHTML = `Start: <span class="tabular">${esc(
          formatTime12(st.start.hour12, st.start.minute, st.start.period)
        )}</span>`;
        this.refs.startBtn.classList.toggle("primary", st.activeTarget === "start");
      }
      if (this.refs.endBtn) {
        this.refs.endBtn.classList.toggle("hidden", !st.hasEnd);
        this.refs.endBtn.innerHTML = `End: <span class="tabular">${esc(
          formatTime12(st.end.hour12, st.end.minute, st.end.period)
        )}</span>`;
        this.refs.endBtn.classList.toggle("primary", st.activeTarget === "end");
      }
      if (this.refs.toggleEndBtn) {
        this.refs.toggleEndBtn.textContent = st.hasEnd ? "Single time" : "+ Add end time";
      }
    } else {
      if (this.refs.customDate) this.refs.customDate.value = st.dateKey;
      this.refs.dateBtns.forEach((b) => {
        b.classList.toggle("primary", b.dataset.tpDate === st.dateKey);
      });
    }

    // Dial Hand smooth shortest-path rotation + glowing arc trail
    const isHour = st.step === "hour";
    const snappedMod = isHour ? (slot.hour12 % 12) * 30 : slot.minute * 6;
    if (overrideAngle === null) {
      this.visualAngle = shortestAngle(this.visualAngle, snappedMod);
    }

    if (this.refs.handGroup) {
      this.refs.handGroup.classList.toggle("no-transition", !animateHand);
      this.refs.handGroup.style.transform = `rotate(${this.visualAngle.toFixed(1)}deg)`;
    }

    if (this.refs.arcTrail) {
      const frac = isHour ? (slot.hour12 === 12 ? 1 : slot.hour12 / 12) : slot.minute / 60;
      const offset = ARC_CIRC * (1 - Math.max(0.03, frac));
      this.refs.arcTrail.style.strokeDashoffset = offset.toFixed(1);
    }

    // Update the 12 dial node labels & highlight cleanly without replacing DOM!
    const values = isHour
      ? [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
      : [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
    this.refs.nodes.forEach((node, idx) => {
      const val = values[idx];
      node.textContent = isHour ? String(val) : pad2(val);
      const active = isHour ? slot.hour12 === val : slot.minute === val;
      node.classList.toggle("active", active);
      node.setAttribute("aria-pressed", active ? "true" : "false");
    });

    if (this.refs.dragHint) {
      this.refs.dragHint.textContent = isHour ? "Drag Hour" : "Drag Minute";
    }

    if (this.refs.previewText) {
      this.refs.previewText.textContent =
        st.mode === "datetime"
          ? `${formatShortDate(st.dateKey)} · ${formatTime12(slot.hour12, slot.minute, slot.period)}`
          : st.hasEnd
          ? formatTimeRange(st.start, st.end)
          : formatTime12(st.start.hour12, st.start.minute, st.start.period);
    }
  }
}
