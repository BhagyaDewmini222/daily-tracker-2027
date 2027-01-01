/**
 * Calendar View — Unified Dark Evil-Purple Witch's Black Cat Design System
 */

import { getDaySummary } from "../domain/algorithms.js";
import {
  daysInMonth,
  daysLeftInYear,
  formatMonthTitle,
  formatReadableDate,
  isPastDate,
} from "../utils/date.js";
import { esc } from "../utils/format.js";
import { icon } from "./icons.js";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function renderCalendarView(container, store) {
  const { state, ui } = store;
  const targetYear = state.profile.targetYear || 2027;
  const daysLeft = daysLeftInYear(ui.today, targetYear);
  const firstDayOffset = new Date(ui.calYear, ui.calMonth, 1).getDay();
  const totalDays = daysInMonth(ui.calYear, ui.calMonth);
  const summary = getDaySummary(state, ui.selectedDate, ui.today);

  const dayCells = Array.from({ length: totalDays }, (_, i) => {
    const dayNum = i + 1;
    const key = `${ui.calYear}-${String(ui.calMonth + 1).padStart(2, "0")}-${String(dayNum).padStart(2, "0")}`;
    const s = getDaySummary(state, key, ui.today);
    const classes = [
      "cal-day tabular",
      key === ui.selectedDate ? "selected" : "",
      key === ui.today ? "today" : "",
      isPastDate(key, ui.today) ? "past" : "",
      s.hasActivity ? "hasdata" : "",
      s.total > 0 && s.percent === 100 ? "perfect" : "",
    ]
      .filter(Boolean)
      .join(" ");

    return `<button type="button" class="${classes}" data-cal-date="${key}" aria-label="${esc(
      formatReadableDate(key)
    )}${s.hasActivity ? `, ${s.percent}% complete` : ""}">${dayNum}</button>`;
  }).join("");

  container.innerHTML = `
    <div class="stack">
      <div class="page-header">
        <div>
          <h1 class="page-title">Calendar</h1>
          <p class="small muted" style="margin:0"><span class="tabular">${daysLeft}</span> days remaining in ${targetYear}</p>
        </div>
        <button type="button" class="btn pill-btn" data-action="cal-today">${icon("Calendar", 15)} Jump to today</button>
      </div>

      <div class="bento-grid">
        <article class="card span-6">
          <div class="row" style="margin-bottom:16px">
            <button type="button" class="icon-btn" data-action="prev-month" aria-label="Previous month">${icon("Back", 17)}</button>
            <h2 class="card-title">${esc(formatMonthTitle(ui.calYear, ui.calMonth))}</h2>
            <button type="button" class="icon-btn" data-action="next-month" aria-label="Next month">${icon("ChevronRight", 17)}</button>
          </div>

          <div class="calendar-grid-frame">
            <div class="calendar-grid">
              ${WEEKDAYS.map((w) => `<div class="weekday-cell">${w}</div>`).join("")}
              ${Array(firstDayOffset).fill("<div></div>").join("")}
              ${dayCells}
            </div>
          </div>

          <div class="xs muted" style="margin-top:14px">
            • Emerald dot = activity &nbsp;·&nbsp; ★ Gold star = 100% day &nbsp;·&nbsp; Ring = today
          </div>
        </article>

        <article class="card span-6">
          <div class="card-head">
            <div class="card-head-left">
              <span class="card-icon-badge">${icon("Moon", 18)}</span>
              <div>
                <h2 class="card-title">${esc(formatReadableDate(ui.selectedDate))}</h2>
                <p class="card-sub tabular">${summary.completed} of ${summary.total} tasks (${
                  summary.percent
                }%) · ${summary.water} glasses</p>
              </div>
            </div>
          </div>

          <div class="progress-track" style="margin-bottom:14px">
            <div class="progress-fill" style="width:${summary.percent}%"></div>
          </div>

          <div class="actions" style="margin-bottom:14px">
            <button type="button" class="btn small primary" data-action="open-in-home">Open in Home</button>
            <button type="button" class="btn small" data-action="open-journal">${icon("Journal", 14)} Journal</button>
            <button type="button" class="btn small" data-action="open-mood">${icon("Mood", 14)} Mood</button>
          </div>

          ${
            summary.focus
              ? `<div class="inner-tile small" style="margin-bottom:10px"><strong>Focus:</strong> ${esc(
                  summary.focus
                )}</div>`
              : ""
          }
          ${
            summary.mood
              ? `<div class="small muted" style="margin-bottom:8px"><strong>Mood:</strong> ${esc(summary.mood)}</div>`
              : ""
          }
          ${
            summary.reflection
              ? `<p class="small muted" style="margin-bottom:12px"><strong>Journal:</strong> ${esc(
                  summary.reflection.slice(0, 180)
                )}${summary.reflection.length > 180 ? "…" : ""}</p>`
              : ""
          }

          <div class="stack-sm">
            ${summary.routineTasks
              .map(
                (t) => `
                <label class="task-row ${t.done ? "done" : ""}" style="cursor:pointer">
                  <input type="checkbox" data-cal-routine="${esc(t.id)}" ${t.done ? "checked" : ""}>
                  <span style="flex:1">${esc(t.task)}</span>
                  ${t.time ? `<span class="xs muted tabular">${esc(t.time)}</span>` : ""}
                </label>`
              )
              .join("")}
            ${summary.quickTasks
              .map(
                (qt) => `
                <label class="task-row ${qt.done ? "done" : ""}" style="cursor:pointer">
                  <input type="checkbox" data-cal-quick="${esc(qt.id)}" ${qt.done ? "checked" : ""}>
                  <span style="flex:1">${esc(qt.text)}</span>
                  <span class="badge">Quick</span>
                </label>`
              )
              .join("")}
            ${
              summary.total === 0
                ? '<div class="inner-tile small muted">No checklist activities recorded for this day.</div>'
                : ""
            }
          </div>
        </article>
      </div>
    </div>
  `;

  container.querySelector("[data-action='prev-month']")?.addEventListener("click", () => store.shiftCalendarMonth(-1));
  container.querySelector("[data-action='next-month']")?.addEventListener("click", () => store.shiftCalendarMonth(1));
  container.querySelector("[data-action='cal-today']")?.addEventListener("click", () => store.jumpToToday());
  container.querySelector("[data-action='open-in-home']")?.addEventListener("click", () => store.navigate("Home"));
  container.querySelector("[data-action='open-journal']")?.addEventListener("click", () => store.navigate("Journal"));
  container.querySelector("[data-action='open-mood']")?.addEventListener("click", () => store.navigate("Mood"));

  container.querySelectorAll("[data-cal-date]").forEach((btn) => {
    btn.addEventListener("click", () => store.selectDate(btn.dataset.calDate));
  });
  container.querySelectorAll("[data-cal-routine]").forEach((cb) => {
    cb.addEventListener("change", () => store.toggleRoutineTask(cb.dataset.calRoutine, ui.selectedDate));
  });
  container.querySelectorAll("[data-cal-quick]").forEach((cb) => {
    cb.addEventListener("change", () => store.toggleQuickTask(cb.dataset.calQuick, ui.selectedDate));
  });
}
