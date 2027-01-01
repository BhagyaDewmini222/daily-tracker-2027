/**
 * Rebuilt Zero-Flicker, Pointer-Draggable, Motioned Witch-Cat Arcane Date & Time Picker.
 * Supports ALL 4 app picker modes — ZERO ugly native browser date/time/month popups anywhere!
 * - `mode: "timetable"` : Draggable 360° SVG Clock Dial + optional Start/End range + minute scrubber
 * - `mode: "datetime"`  : Dual-tab Custom Arcane Calendar Grid + Draggable 360° Clock Dial
 * - `mode: "date"`      : Custom Motioned Witch Calendar Grid + Year/Month switcher + quick presets + optional Clear
 * - `mode: "month"`     : Custom 12-Month Arcane Grimoire Grid + Year switcher + "All time" quick option
 */

import {
  addDays,
  formatMonthTitle,
  formatShortDate,
  isValidDateKey,
  parseDateKey,
  todayKey,
} from "../utils/date.js";
import { esc } from "../utils/format.js";
import { decorateSpookyBranches } from "./branchBorders.js";
import { icon } from "./icons.js";

/* -------------------------------------------------------------------------- */
/*  Pure Math, Parsing & Formatting Helpers (100% Unit-Testable)              */
/* -------------------------------------------------------------------------- */

export const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const WEEKDAY_HEADERS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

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

export function formatMonthKeyLabel(monthKey) {
  if (!monthKey || monthKey === "all") return "All time";
  const m = String(monthKey).match(/^(\d{4})-(\d{2})$/);
  if (!m) return String(monthKey);
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  if (mo < 0 || mo > 11) return String(monthKey);
  return formatMonthTitle(y, mo);
}

/**
 * Pure 42-cell calendar grid builder for the custom Arcane Date Picker.
 */
export function buildArcaneCalendarCells(year, monthIndex) {
  const firstDow = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const prevDays = new Date(year, monthIndex, 0).getDate();
  const cells = [];

  for (let i = firstDow - 1; i >= 0; i--) {
    const d = prevDays - i;
    const dt = new Date(year, monthIndex - 1, d);
    const dk = `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
    cells.push({ dateKey: dk, day: d, outside: true });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dk = `${year}-${pad2(monthIndex + 1)}-${pad2(d)}`;
    cells.push({ dateKey: dk, day: d, outside: false });
  }
  let nextDay = 1;
  while (cells.length % 7 !== 0 || cells.length < 35) {
    const dt = new Date(year, monthIndex + 1, nextDay++);
    const dk = `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
    cells.push({ dateKey: dk, day: dt.getDate(), outside: true });
  }
  return cells;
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
/*  Persistent-DOM Draggable Arcane Date & Time Picker Controller             */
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
    title = "",
    initialValue = "",
    allowClear = false,
    allowAllTime = false,
    onConfirm = () => {},
  }) {
    if (!this.modalEl) return;
    this.previousFocus = document.activeElement;
    const today = todayKey();
    const todayParsed = parseDateKey(today);

    if (mode === "date") {
      const valid = isValidDateKey(initialValue) ? initialValue : today;
      const p = parseDateKey(valid);
      this.state = {
        mode: "date",
        title: title || "Choose arcane date",
        dateKey: isValidDateKey(initialValue) ? initialValue : today,
        calYear: p.year,
        calMonth: p.monthIndex,
        allowClear: Boolean(allowClear),
        start: { hour12: 8, minute: 0, period: "AM" },
        hasEnd: false,
        end: { hour12: 9, minute: 0, period: "AM" },
        activeTarget: "start",
        step: "hour",
        datetimeTab: "date",
        onConfirm,
      };
    } else if (mode === "month") {
      const m = typeof initialValue === "string" ? initialValue.match(/^(\d{4})-(\d{2})$/) : null;
      const year = m ? Number(m[1]) : todayParsed.year;
      const monthIdx = m ? Math.min(11, Math.max(0, Number(m[2]) - 1)) : todayParsed.monthIndex;
      this.state = {
        mode: "month",
        title: title || "Choose month",
        monthKey: m ? `${year}-${pad2(monthIdx + 1)}` : initialValue === "all" ? "all" : `${year}-${pad2(monthIdx + 1)}`,
        calYear: year,
        calMonth: monthIdx,
        allowAllTime: Boolean(allowAllTime),
        dateKey: today,
        start: { hour12: 8, minute: 0, period: "AM" },
        hasEnd: false,
        end: { hour12: 9, minute: 0, period: "AM" },
        activeTarget: "start",
        step: "hour",
        datetimeTab: "date",
        onConfirm,
      };
    } else if (mode === "datetime") {
      const parsed = fromDatetimeLocal(initialValue, today);
      const p = parseDateKey(parsed.dateKey);
      this.state = {
        mode: "datetime",
        title: title || "Schedule date & time",
        dateKey: parsed.dateKey,
        calYear: p.year,
        calMonth: p.monthIndex,
        datetimeTab: "time",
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
        title: title || "Choose ritual time",
        dateKey: today,
        calYear: todayParsed.year,
        calMonth: todayParsed.monthIndex,
        datetimeTab: "time",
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

    // Mount DOM ONCE — zero flicker while interacting!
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

  confirm(overrideValue = undefined) {
    if (!this.state) return;
    const st = this.state;
    const cb = st.onConfirm;
    let formatted = overrideValue;
    if (formatted === undefined) {
      if (st.mode === "date") {
        formatted = st.dateKey;
      } else if (st.mode === "month") {
        formatted = st.monthKey;
      } else if (st.mode === "datetime") {
        formatted = toDatetimeLocal(st.dateKey, st.start.hour12, st.start.minute, st.start.period);
      } else {
        formatted = st.hasEnd ? formatTimeRange(st.start, st.end) : formatTimeRange(st.start, null);
      }
    }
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
    if (
      (this.state.mode === "timetable" || (this.state.mode === "datetime" && this.state.datetimeTab === "time")) &&
      (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "ArrowRight")
    ) {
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
    const plus7 = addDays(today, 7);
    const plus30 = addDays(today, 30);

    const isTimeMode = st.mode === "timetable" || st.mode === "datetime";
    const isDateCapable = st.mode === "date" || st.mode === "datetime";
    const isMonthMode = st.mode === "month";

    const nodesHtml = Array.from({ length: 12 }, (_, idx) => {
      const rad = ((idx * 30 - 90) * Math.PI) / 180;
      const x = DIAL_CENTER + Math.cos(rad) * DIAL_RING_R;
      const y = DIAL_CENTER + Math.sin(rad) * DIAL_RING_R;
      return `<button type="button" class="tp-node tabular" style="left:${x.toFixed(1)}px;top:${y.toFixed(
        1
      )}px" data-tp-idx="${idx}"></button>`;
    }).join("");

    const calendarBlockHtml = `
      <div class="tp-cal-panel ${st.mode === "datetime" && st.datetimeTab !== "date" ? "hidden" : ""}" id="tpCalPanel">
        <div class="tp-cal-nav">
          <button type="button" class="icon-btn" id="tpCalPrevYear" aria-label="Previous year">«</button>
          <button type="button" class="icon-btn" id="tpCalPrevMonth" aria-label="Previous month">${icon("Back", 15)}</button>
          <strong class="tp-cal-title" id="tpCalTitle"></strong>
          <button type="button" class="icon-btn" id="tpCalNextMonth" aria-label="Next month">${icon("ChevronRight", 15)}</button>
          <button type="button" class="icon-btn" id="tpCalNextYear" aria-label="Next year">»</button>
        </div>
        <div class="tp-cal-weekdays">
          ${WEEKDAY_HEADERS.map((w) => `<span>${w}</span>`).join("")}
        </div>
        <div class="tp-cal-grid" id="tpCalGrid"></div>
        <div class="tp-presets" style="margin-top:10px">
          <button type="button" class="tp-chip" data-tp-date="${today}">Today</button>
          <button type="button" class="tp-chip" data-tp-date="${tomorrow}">Tomorrow</button>
          <button type="button" class="tp-chip" data-tp-date="${plus7}">+1 Week</button>
          <button type="button" class="tp-chip" data-tp-date="${plus30}">+1 Month</button>
        </div>
      </div>
    `;

    const monthBlockHtml = `
      <div class="tp-month-panel" id="tpMonthPanel">
        <div class="tp-cal-nav">
          <button type="button" class="icon-btn" id="tpMonthPrevYear" aria-label="Previous year">${icon("Back", 15)}</button>
          <strong class="tp-cal-title tabular" id="tpMonthYearTitle"></strong>
          <button type="button" class="icon-btn" id="tpMonthNextYear" aria-label="Next year">${icon("ChevronRight", 15)}</button>
        </div>
        <div class="tp-month-grid" id="tpMonthGrid">
          ${SHORT_MONTHS.map(
            (m, idx) => `<button type="button" class="tp-month-cell" data-tp-month-idx="${idx}">${m}</button>`
          ).join("")}
        </div>
        ${
          st.allowAllTime
            ? `<div class="tp-presets" style="margin-top:10px">
                <button type="button" class="tp-chip" id="tpMonthAllBtn">✦ All time</button>
                <button type="button" class="tp-chip" id="tpMonthThisBtn">This month</button>
              </div>`
            : ""
        }
      </div>
    `;

    const timeBlockHtml = `
      <div class="tp-time-panel ${st.mode === "datetime" && st.datetimeTab !== "time" ? "hidden" : ""}" id="tpTimePanel">
        ${
          st.mode === "timetable"
            ? `<div class="tp-range-bar">
                <div class="actions" style="gap:6px">
                  <button type="button" class="btn small" id="tpStartBtn" data-tp-target="start"></button>
                  <button type="button" class="btn small hidden" id="tpEndBtn" data-tp-target="end"></button>
                </div>
                <button type="button" class="link-btn xs" id="tpToggleEndBtn"></button>
              </div>`
            : ""
        }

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
            <circle id="tpArcTrail" cx="${DIAL_CENTER}" cy="${DIAL_CENTER}" r="102" fill="none"
              stroke="url(#tpArcGrad)" stroke-width="4" stroke-linecap="round"
              stroke-dasharray="${ARC_CIRC.toFixed(1)}" stroke-dashoffset="${ARC_CIRC.toFixed(1)}"
              transform="rotate(-90 ${DIAL_CENTER} ${DIAL_CENTER})"/>
            <circle cx="${DIAL_CENTER}" cy="${DIAL_CENTER}" r="60" fill="none" stroke="#a855f7" stroke-opacity="0.2" stroke-dasharray="3 5"/>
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

        <div class="tp-scrubber" id="tpScrubber" aria-label="Drag horizontally to fine-tune minutes">
          <span class="xs muted">◀ Drag to scrub minutes ▶</span>
        </div>

        <div class="row" style="justify-content:center;gap:6px;margin-top:8px">
          <button type="button" class="btn small" data-tp-nudge="-15">-15m</button>
          <button type="button" class="btn small" data-tp-nudge="-5">-5m</button>
          <button type="button" class="btn small" data-tp-nudge="-1">-1m</button>
          <button type="button" class="btn small" data-tp-nudge="1">+1m</button>
          <button type="button" class="btn small" data-tp-nudge="5">+5m</button>
        </div>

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
      </div>
    `;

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
          <button type="button" class="icon-btn" id="tpCloseBtn" data-tp-close aria-label="Close picker">${icon(
            "Close",
            16
          )}</button>
        </div>

        ${
          st.mode === "datetime"
            ? `<div class="tp-mode-tabs" role="tablist">
                <button type="button" class="tp-tab-btn" id="tpTabDate" data-tp-tab="date">${icon("Calendar", 14)} <span id="tpTabDateLbl"></span></button>
                <button type="button" class="tp-tab-btn" id="tpTabTime" data-tp-tab="time">${icon("Clock", 14)} <span id="tpTabTimeLbl"></span></button>
              </div>`
            : ""
        }

        ${isDateCapable ? calendarBlockHtml : ""}
        ${isMonthMode ? monthBlockHtml : ""}
        ${isTimeMode ? timeBlockHtml : ""}

        <div class="tp-footer">
          <span class="xs muted tabular" id="tpPreviewText"></span>
          <div class="actions">
            ${st.mode === "date" && st.allowClear ? `<button type="button" class="btn small ghost" id="tpClearBtn">Clear</button>` : ""}
            <button type="button" class="btn small" data-tp-close>Cancel</button>
            <button type="button" class="btn small primary" id="tpConfirmBtn">${icon("Check", 14)} ${
              st.mode === "date" ? "Set date" : st.mode === "month" ? "Set month" : "Set time"
            }</button>
          </div>
        </div>
      </div>
    `;

    decorateSpookyBranches(this.modalEl);

    this.refs = {
      dialog: this.modalEl.querySelector("#tpDialog"),
      auraTag: this.modalEl.querySelector("#tpAuraTag"),
      closeBtn: this.modalEl.querySelector("#tpCloseBtn"),
      tabDate: this.modalEl.querySelector("#tpTabDate"),
      tabTime: this.modalEl.querySelector("#tpTabTime"),
      tabDateLbl: this.modalEl.querySelector("#tpTabDateLbl"),
      tabTimeLbl: this.modalEl.querySelector("#tpTabTimeLbl"),
      calPanel: this.modalEl.querySelector("#tpCalPanel"),
      calTitle: this.modalEl.querySelector("#tpCalTitle"),
      calGrid: this.modalEl.querySelector("#tpCalGrid"),
      monthYearTitle: this.modalEl.querySelector("#tpMonthYearTitle"),
      monthCells: [...this.modalEl.querySelectorAll("[data-tp-month-idx]")],
      timePanel: this.modalEl.querySelector("#tpTimePanel"),
      startBtn: this.modalEl.querySelector("#tpStartBtn"),
      endBtn: this.modalEl.querySelector("#tpEndBtn"),
      toggleEndBtn: this.modalEl.querySelector("#tpToggleEndBtn"),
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
    this.modalEl.querySelector("#tpClearBtn")?.addEventListener("click", () => this.confirm(""));

    // Datetime tabs (Custom Arcane Calendar <-> Draggable Clock)
    this.modalEl.querySelectorAll("[data-tp-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        st.datetimeTab = btn.dataset.tpTab;
        this.syncDom({ animateHand: false });
      });
    });

    // Calendar navigation (Date & Datetime modes)
    const shiftCal = (dMonth, dYear = 0) => {
      const dt = new Date(st.calYear + dYear, st.calMonth + dMonth, 1);
      st.calYear = dt.getFullYear();
      st.calMonth = dt.getMonth();
      this.syncDom({ animateHand: false });
    };
    this.modalEl.querySelector("#tpCalPrevYear")?.addEventListener("click", () => shiftCal(0, -1));
    this.modalEl.querySelector("#tpCalNextYear")?.addEventListener("click", () => shiftCal(0, 1));
    this.modalEl.querySelector("#tpCalPrevMonth")?.addEventListener("click", () => shiftCal(-1, 0));
    this.modalEl.querySelector("#tpCalNextMonth")?.addEventListener("click", () => shiftCal(1, 0));

    // Delegated click on calendar day grid
    this.refs.calGrid?.addEventListener("click", (e) => {
      const cell = e.target.closest("[data-cal-day]");
      if (!cell) return;
      const dk = cell.dataset.calDay;
      if (!isValidDateKey(dk)) return;
      st.dateKey = dk;
      const p = parseDateKey(dk);
      st.calYear = p.year;
      st.calMonth = p.monthIndex;
      if (st.mode === "datetime") {
        // Auto-flip back to Clock Dial after picking a date!
        st.datetimeTab = "time";
      }
      this.syncDom({ animateHand: false });
    });

    // Month Picker controls
    this.modalEl.querySelector("#tpMonthPrevYear")?.addEventListener("click", () => {
      st.calYear -= 1;
      this.syncDom({ animateHand: false });
    });
    this.modalEl.querySelector("#tpMonthNextYear")?.addEventListener("click", () => {
      st.calYear += 1;
      this.syncDom({ animateHand: false });
    });
    this.refs.monthCells.forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.tpMonthIdx);
        st.calMonth = idx;
        st.monthKey = `${st.calYear}-${pad2(idx + 1)}`;
        this.syncDom({ animateHand: false });
      });
    });
    this.modalEl.querySelector("#tpMonthAllBtn")?.addEventListener("click", () => {
      st.monthKey = "all";
      this.confirm("all");
    });
    this.modalEl.querySelector("#tpMonthThisBtn")?.addEventListener("click", () => {
      const p = parseDateKey(today);
      st.calYear = p.year;
      st.calMonth = p.monthIndex;
      st.monthKey = `${p.year}-${pad2(p.monthIndex + 1)}`;
      this.syncDom({ animateHand: false });
    });

    // Date quick chips
    this.refs.dateBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        st.dateKey = btn.dataset.tpDate;
        const p = parseDateKey(st.dateKey);
        st.calYear = p.year;
        st.calMonth = p.monthIndex;
        if (st.mode === "datetime") st.datetimeTab = "time";
        this.syncDom({ animateHand: false });
      });
    });

    // Time controls (Timetable & Datetime modes)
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

    if (this.refs.dialShell) {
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

      this.refs.dialShell.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        this.draggingDial = true;
        this.refs.dialShell.classList.add("dragging");
        this.refs.dialShell.setPointerCapture?.(e.pointerId);
        applyDialPointer(e.clientX, e.clientY, true);
      });

      this.refs.dialShell.addEventListener("pointermove", (e) => {
        if (!this.draggingDial) return;
        applyDialPointer(e.clientX, e.clientY, true);
      });

      const finishDialDrag = (e) => {
        if (!this.draggingDial) return;
        this.draggingDial = false;
        this.refs.dialShell.classList.remove("dragging");
        applyDialPointer(e.clientX, e.clientY, false);
        if (st.step === "hour") {
          setTimeout(() => {
            if (!this.state || this.draggingDial) return;
            st.step = "minute";
            this.syncDom({ animateHand: true });
          }, 160);
        }
      };

      this.refs.dialShell.addEventListener("pointerup", finishDialDrag);
      this.refs.dialShell.addEventListener("pointercancel", () => {
        this.draggingDial = false;
        this.refs.dialShell?.classList.remove("dragging");
      });
    }

    if (this.refs.scrubber) {
      this.refs.scrubber.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        this.draggingScrubber = true;
        this.scrubberLastX = e.clientX;
        this.refs.scrubber.classList.add("dragging");
        this.refs.scrubber.setPointerCapture?.(e.pointerId);
      });
      this.refs.scrubber.addEventListener("pointermove", (e) => {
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
      this.refs.scrubber.addEventListener("pointerup", endScrub);
      this.refs.scrubber.addEventListener("pointercancel", endScrub);
    }

    this.modalEl.querySelectorAll("[data-tp-nudge]").forEach((btn) => {
      btn.addEventListener("click", () => this.nudgeMinutes(Number(btn.dataset.tpNudge), true));
    });

    this.modalEl.querySelectorAll("[data-tp-rel-min]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mins = Number(btn.dataset.tpRelMin);
        const dt = new Date(Date.now() + mins * 60 * 1000);
        const conv = from24Hour(dt.getHours());
        st.dateKey = `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
        st.calYear = dt.getFullYear();
        st.calMonth = dt.getMonth();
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
        const parsed = parseDateKey(st.dateKey);
        st.calYear = parsed.year;
        st.calMonth = parsed.monthIndex;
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
    const today = todayKey();

    // Header aura badge
    this.refs.dialog.classList.remove("aura-dawn", "aura-day", "aura-twilight", "aura-night");
    if (st.mode === "date" || st.mode === "month") {
      this.refs.dialog.classList.add("aura-twilight");
      if (this.refs.auraTag) {
        this.refs.auraTag.innerHTML = `${icon("Calendar", 13)} Witch's Grimoire Calendar`;
      }
    } else {
      const aura = getTimeAura(slot.hour12, slot.period);
      this.refs.dialog.classList.add(aura.cls);
      if (this.refs.auraTag) {
        this.refs.auraTag.innerHTML = `${icon(aura.ico, 13)} ${esc(aura.label)}`;
      }
    }

    // Datetime dual-tab toggling
    if (st.mode === "datetime") {
      const onDate = st.datetimeTab === "date";
      this.refs.calPanel?.classList.toggle("hidden", !onDate);
      this.refs.timePanel?.classList.toggle("hidden", onDate);
      this.refs.tabDate?.classList.toggle("active", onDate);
      this.refs.tabTime?.classList.toggle("active", !onDate);
      if (this.refs.tabDateLbl) this.refs.tabDateLbl.textContent = formatShortDate(st.dateKey);
      if (this.refs.tabTimeLbl) {
        this.refs.tabTimeLbl.textContent = formatTime12(slot.hour12, slot.minute, slot.period);
      }
    }

    // Render Custom Arcane Calendar Grid (Date & Datetime modes)
    if (this.refs.calGrid && this.refs.calTitle) {
      this.refs.calTitle.textContent = formatMonthTitle(st.calYear, st.calMonth);
      const cells = buildArcaneCalendarCells(st.calYear, st.calMonth);
      this.refs.calGrid.innerHTML = cells
        .map((c) => {
          const isSel = c.dateKey === st.dateKey;
          const isToday = c.dateKey === today;
          return `<button type="button" class="tp-cal-day tabular ${c.outside ? "outside" : ""} ${
            isToday ? "is-today" : ""
          } ${isSel ? "is-selected" : ""}" data-cal-day="${c.dateKey}" aria-pressed="${
            isSel ? "true" : "false"
          }">${c.day}</button>`;
        })
        .join("");

      this.refs.dateBtns.forEach((b) => {
        b.classList.toggle("active", b.dataset.tpDate === st.dateKey);
      });
    }

    // Render Custom Arcane Month Grid (Month mode)
    if (st.mode === "month") {
      if (this.refs.monthYearTitle) this.refs.monthYearTitle.textContent = String(st.calYear);
      this.refs.monthCells.forEach((btn) => {
        const idx = Number(btn.dataset.tpMonthIdx);
        const mk = `${st.calYear}-${pad2(idx + 1)}`;
        const active = st.monthKey === mk;
        btn.classList.toggle("is-selected", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    // Update Time Dial controls
    if (st.mode === "timetable" || st.mode === "datetime") {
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
      }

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
    }

    if (this.refs.previewText) {
      if (st.mode === "date") {
        this.refs.previewText.textContent = formatShortDate(st.dateKey);
      } else if (st.mode === "month") {
        this.refs.previewText.textContent = formatMonthKeyLabel(st.monthKey);
      } else if (st.mode === "datetime") {
        this.refs.previewText.textContent = `${formatShortDate(st.dateKey)} · ${formatTime12(
          slot.hour12,
          slot.minute,
          slot.period
        )}`;
      } else {
        this.refs.previewText.textContent = st.hasEnd
          ? formatTimeRange(st.start, st.end)
          : formatTime12(st.start.hour12, st.start.minute, st.start.period);
      }
    }
  }
}
