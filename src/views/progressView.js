/**
 * Insights & Progress View — Unified Dark Evil-Purple Witch's Black Cat Design System
 */

import {
  computeMonthlyAnalytics,
  computeUserLevel,
  computeWeeklyAnalytics,
  computeYearAnalytics,
} from "../domain/algorithms.js";
import { formatMonthTitle, formatShortDate } from "../utils/date.js";
import { esc } from "../utils/format.js";
import { icon } from "./icons.js";

export function renderProgressView(container, store) {
  const { state, ui } = store;
  const targetYear = state.profile.targetYear || 2027;
  const weekly = computeWeeklyAnalytics(state, ui.today);
  const yearly = computeYearAnalytics(state, ui.today, targetYear);
  const monthly = computeMonthlyAnalytics(state, ui.progressMonthYear, ui.progressMonthIndex, ui.today);
  const levelInfo = computeUserLevel(state);

  const moodSummaryEntries = Object.entries(monthly.moodCounts).sort((a, b) => b[1] - a[1]);

  container.innerHTML = `
    <div class="stack">
      <div class="page-header">
        <div>
          <h1 class="page-title">Insights & Wrapped</h1>
          <p class="small muted" style="margin:0">Level ${levelInfo.level} · ${esc(levelInfo.rank)} (${levelInfo.xp.toLocaleString()} XP)</p>
        </div>
        <span class="pill tabular">${icon("Flame", 14)} Checklist streak: ${weekly.dailyStreak}d</span>
      </div>

      <div class="bento-grid">
        <article class="card span-4">
          <div class="small muted">7-Day Average</div>
          <div class="stat-value tabular" style="margin:6px 0 10px">${weekly.avgPercent}%</div>
          <div class="progress-track"><div class="progress-fill" style="width:${weekly.avgPercent}%"></div></div>
        </article>

        <article class="card span-4">
          <div class="small muted">Tasks Completed</div>
          <div class="stat-value tabular" style="margin:6px 0 4px">${weekly.tasksCompleted}</div>
          <div class="xs muted">in the last 7 days</div>
        </article>

        <article class="card span-4">
          <div class="small muted">Active Days</div>
          <div class="stat-value tabular" style="margin:6px 0 4px">${weekly.activeDays}/7</div>
          <div class="xs muted">days with completed rituals</div>
        </article>

        <article class="card span-12">
          <div class="card-head">
            <div class="card-head-left">
              <span class="card-icon-badge">${icon("Progress", 18)}</span>
              <div>
                <h2 class="card-title">Weekly Overview</h2>
                <p class="card-sub">Daily checklist completion over the last 7 days</p>
              </div>
            </div>
          </div>

          <div class="bar-chart">
            ${weekly.days
              .map(
                (d) => `
                <div class="bar-col" title="${esc(d.dateKey)}: ${d.completed}/${d.total} (${d.percent}%)">
                  <span class="xs muted tabular">${d.percent}%</span>
                  <div class="bar-track">
                    <div class="bar-fill" style="height:${Math.max(4, d.percent)}%"></div>
                  </div>
                  <span class="xs muted">${esc(d.weekday)}</span>
                </div>`
              )
              .join("")}
          </div>
        </article>

        <article class="card span-6">
          <div class="small muted">${targetYear} Year Progress</div>
          <div class="stat-value tabular" style="margin:6px 0 10px">${yearly.currentDay} / ${yearly.totalDays}</div>
          <div class="progress-track"><div class="progress-fill" style="width:${yearly.yearPercent}%"></div></div>
          <div class="xs muted tabular" style="margin-top:8px">${yearly.yearPercent}% elapsed · ${yearly.daysLeft} days left</div>
        </article>

        <article class="card span-6">
          <div class="small muted">${targetYear} Totals</div>
          <div class="stat-value tabular" style="margin:6px 0 4px">${yearly.activeDays} active days</div>
          <div class="small muted tabular">${yearly.totalCompleted} tasks finished · ${yearly.journalCount} journal entries</div>
        </article>

        <article class="card span-12">
          <div class="card-head">
            <div class="card-head-left">
              <span class="card-icon-badge">${icon("Calendar", 17)}</span>
              <div>
                <h2 class="card-title">Monthly Summary</h2>
                <p class="card-sub">Per-month consistency, best day, and mood balance</p>
              </div>
            </div>
            <div class="actions">
              <button type="button" class="icon-btn" data-action="prog-prev-month" aria-label="Previous month">${icon("Back", 16)}</button>
              <span class="pill">${esc(formatMonthTitle(ui.progressMonthYear, ui.progressMonthIndex))}</span>
              <button type="button" class="icon-btn" data-action="prog-next-month" aria-label="Next month">${icon("ChevronRight", 16)}</button>
            </div>
          </div>

          <div class="bento-grid">
            <div class="inner-tile span-4">
              <div class="xs muted">Active days in month</div>
              <div class="stat-value tabular" style="font-size:1.55rem;margin-top:4px">${monthly.activeDays} / ${monthly.totalDaysInMonth}</div>
            </div>
            <div class="inner-tile span-4">
              <div class="xs muted">Avg completion (active days)</div>
              <div class="stat-value tabular" style="font-size:1.55rem;margin-top:4px">${monthly.avgActivePercent}%</div>
            </div>
            <div class="inner-tile span-4">
              <div class="xs muted">Tasks completed in month</div>
              <div class="stat-value tabular" style="font-size:1.55rem;margin-top:4px">${monthly.totalCompleted}</div>
            </div>
          </div>

          <p class="small muted" style="margin:14px 0 0">
            ${
              monthly.bestDay
                ? `Best day: <strong>${esc(formatShortDate(monthly.bestDay.dateKey))}</strong> (${monthly.bestDay.percent}% · ${monthly.bestDay.completed} tasks)`
                : "No completed tasks recorded in this month yet."
            }
          </p>

          ${
            moodSummaryEntries.length
              ? `<div class="actions" style="margin-top:10px">
                  ${moodSummaryEntries
                    .map(([m, c]) => `<span class="pill tabular">${esc(m)}: ${c}</span>`)
                    .join("")}
                </div>`
              : ""
          }
        </article>
      </div>
    </div>
  `;

  container.querySelector("[data-action='prog-prev-month']")?.addEventListener("click", () => {
    store.shiftProgressMonth(-1);
  });
  container.querySelector("[data-action='prog-next-month']")?.addEventListener("click", () => {
    store.shiftProgressMonth(1);
  });
}
