/**
 * Mood Tracker View — Unified Dark Evil-Purple Witch's Black Cat Design System
 * Uses matching expressive circular SVG faces + full 6-mood support + monthly breakdown.
 */

import { getDayRecord, getMoodHistory } from "../domain/algorithms.js";
import { MOOD_OPTIONS } from "../domain/templates.js";
import { formatReadableDate, formatShortDate } from "../utils/date.js";
import { esc } from "../utils/format.js";
import { D1_MOOD_FACES, icon, renderMoodFaceSvg } from "./icons.js";
import { formatMonthKeyLabel } from "./timePicker.js";

export function renderMoodView(container, store) {
  const { state, ui } = store;
  const day = getDayRecord(state, ui.selectedDate);
  const chosen = day.mood || "";
  const monthFilter = ui.moodMonthFilter || ui.selectedDate.slice(0, 7);
  const history = getMoodHistory(state, monthFilter);

  container.innerHTML = `
    <div class="stack">
      <div class="page-header">
        <div>
          <h1 class="page-title">Mood</h1>
          <p class="small muted" style="margin:0">How are you feeling on ${esc(formatReadableDate(ui.selectedDate))}?</p>
        </div>
        <div class="actions">
          <button type="button" id="moodDatePickBtn" class="time-trigger-btn tabular" aria-label="Select mood date">
            ${icon("Calendar", 15)}
            <span>${esc(formatShortDate(ui.selectedDate))}</span>
          </button>
          ${
            ui.selectedDate !== ui.today
              ? `<button type="button" class="btn small" data-action="mood-today">Today</button>`
              : ""
          }
        </div>
      </div>

      <article class="card">
        <div class="mood-faces-row">
          ${D1_MOOD_FACES.map(
            (f) => `
            <button type="button" class="mood-face-btn ${chosen === f.id ? "selected" : ""}" data-pick-mood="${esc(
              f.id
            )}" aria-pressed="${chosen === f.id ? "true" : "false"}">
              ${renderMoodFaceSvg(f, 40)}
              <span>${esc(f.short)}</span>
            </button>`
          ).join("")}
        </div>

        <div class="actions" style="margin-top:8px">
          ${MOOD_OPTIONS.filter((m) => !D1_MOOD_FACES.some((f) => f.id === m.id))
            .map(
              (m) => `
              <button type="button" class="btn small ${chosen === m.id ? "primary" : ""}" data-pick-mood="${esc(
                m.id
              )}">${esc(m.id)}</button>`
            )
            .join("")}
          ${
            chosen
              ? `<span class="small muted">Selected: <strong>${esc(chosen)}</strong> (tap again to clear)</span>`
              : ""
          }
        </div>
      </article>

      <article class="card">
        <div class="card-head">
          <div class="card-head-left">
            <span class="card-icon-badge" style="color:var(--orchid-400)">${icon("Mood", 18)}</span>
            <div>
              <h2 class="card-title">Mood Insights (${history.total})</h2>
              <p class="card-sub">Distribution and daily mood log</p>
            </div>
          </div>
          <div class="actions">
            <button type="button" id="moodMonthPickBtn" class="time-trigger-btn tabular" aria-label="Filter mood by month">
              ${icon("Calendar", 14)}
              <span>${esc(formatMonthKeyLabel(monthFilter))}</span>
            </button>
            <button type="button" class="btn small ${
              monthFilter === "all" ? "primary" : ""
            }" data-action="mood-all">All time</button>
          </div>
        </div>

        ${
          history.summary.length
            ? `<div class="stack-sm" style="margin-bottom:16px">
                ${history.summary
                  .map(
                    (s) => `
                    <div>
                      <div class="row small" style="margin-bottom:5px">
                        <span>${esc(s.mood)}</span>
                        <span class="muted tabular">${s.count} day${s.count === 1 ? "" : "s"} (${s.share}%)</span>
                      </div>
                      <div class="progress-track"><div class="progress-fill" style="width:${s.share}%"></div></div>
                    </div>`
                  )
                  .join("")}
              </div>`
            : ""
        }

        <div class="stack-sm">
          ${
            history.entries
              .map(
                (e) => `
                <div class="task-row">
                  <button type="button" class="link-btn" data-mood-goto="${e.dateKey}" style="flex:1;justify-content:flex-start">
                    ${esc(formatShortDate(e.dateKey))}
                  </button>
                  <span class="badge">${esc(e.mood)}</span>
                </div>`
              )
              .join("") || '<div class="inner-tile small muted">No moods recorded for this period yet.</div>'
          }
        </div>
      </article>
    </div>
  `;

  container.querySelector("#moodDatePickBtn")?.addEventListener("click", () => {
    store.openDatePicker?.({
      title: "Select mood date",
      initialValue: ui.selectedDate,
      onConfirm: (dateKey) => {
        if (dateKey) store.selectDate(dateKey);
      },
    });
  });

  container.querySelector("[data-action='mood-today']")?.addEventListener("click", () => store.jumpToToday());

  container.querySelectorAll("[data-pick-mood]").forEach((btn) => {
    btn.addEventListener("click", () => store.setMood(btn.dataset.pickMood, ui.selectedDate));
  });

  container.querySelector("#moodMonthPickBtn")?.addEventListener("click", () => {
    store.openMonthPicker?.({
      title: "Filter moods by month",
      initialValue: monthFilter,
      allowAllTime: true,
      onConfirm: (monthKey) => {
        store.setMoodMonthFilter(monthKey || "all");
      },
    });
  });

  container.querySelector("[data-action='mood-all']")?.addEventListener("click", () => {
    store.setMoodMonthFilter("all");
  });

  container.querySelectorAll("[data-mood-goto]").forEach((btn) => {
    btn.addEventListener("click", () => store.selectDate(btn.dataset.moodGoto));
  });
}
