/**
 * Insights, Predictive Intelligence & Progress View — Dark Evil-Purple Witch's Black Cat Design System
 */

import {
  computeMonthlyAnalytics,
  computeUserLevel,
  computeWeeklyAnalytics,
  computeYearAnalytics,
} from "../domain/algorithms.js";
import { computeFullIntelligenceSnapshot } from "../domain/intelligence.js";
import { formatMonthTitle, formatShortDate } from "../utils/date.js";
import { esc, formatLKR } from "../utils/format.js";
import { icon } from "./icons.js";

export function renderProgressView(container, store) {
  const { state, ui } = store;
  const targetYear = state.profile.targetYear || 2027;
  const weekly = computeWeeklyAnalytics(state, ui.today);
  const yearly = computeYearAnalytics(state, ui.today, targetYear);
  const monthly = computeMonthlyAnalytics(state, ui.progressMonthYear, ui.progressMonthIndex, ui.today);
  const levelInfo = computeUserLevel(state);
  const intel = computeFullIntelligenceSnapshot(state, ui, new Date());
  const { momentum, burnout, habits: habitIntel, goals: goalForecasts, finance: finForecast } = intel;

  const activeGoals = goalForecasts.filter((g) => g.status !== "completed");
  const topGoal = activeGoals[0] || null;
  const moodSummaryEntries = Object.entries(monthly.moodCounts).sort((a, b) => b[1] - a[1]);

  const trendText =
    momentum.trend === "rising"
      ? `↗ Rising (+${momentum.trendDelta}% vs prior week)`
      : momentum.trend === "dip"
        ? `↘ Dip (${momentum.trendDelta}% vs prior week)`
        : "→ Steady momentum";

  container.innerHTML = `
    <div class="stack">
      <div class="page-header">
        <div>
          <h1 class="page-title">Insights &amp; Intelligence</h1>
          <p class="small muted" style="margin:0">Level ${levelInfo.level} · ${esc(levelInfo.rank)} (${levelInfo.xp.toLocaleString()} XP)</p>
        </div>
        <span class="pill tabular">${icon("Flame", 14)} Checklist streak: ${weekly.dailyStreak}d</span>
      </div>

      <div class="bento-grid">
        <!-- Luka Predictive Intelligence Briefing -->
        <article class="card span-12">
          <div class="card-head">
            <div class="card-head-left">
              <span class="card-icon-badge">${icon("Sparkle", 18)}</span>
              <div>
                <h2 class="card-title">Luka Predictive Intelligence</h2>
                <p class="card-sub">14-day exponential momentum, burnout shield, goal velocity &amp; LKR month-end forecast</p>
              </div>
            </div>
            <span class="momentum-grade-badge grade-${esc(momentum.grade.toLowerCase())}">${esc(momentum.grade)}</span>
          </div>

          <div class="bento-grid">
            <div class="inner-tile span-4">
              <div class="xs muted">14-Day Momentum Index</div>
              <div class="stat-value tabular" style="font-size:1.55rem;margin-top:4px">${momentum.momentumScore}/100</div>
              <div class="xs ${
                momentum.trend === "rising" ? "text-ok" : momentum.trend === "dip" ? "text-warn" : "muted"
              }" style="margin-top:4px">${esc(trendText)}</div>
            </div>

            <div class="inner-tile span-4">
              <div class="xs muted">Burnout &amp; Energy Shield</div>
              <div class="stat-value" style="font-size:1.4rem;margin-top:4px;text-transform:capitalize;color:${
                burnout.level === "high"
                  ? "var(--status-danger)"
                  : burnout.level === "moderate"
                    ? "var(--status-warn)"
                    : "var(--status-success)"
              }">${esc(burnout.level)} risk</div>
              <div class="xs muted" style="margin-top:4px">${esc(burnout.recommendation)}</div>
            </div>

            <div class="inner-tile span-4">
              <div class="xs muted">Month-End LKR Forecast</div>
              <div class="stat-value tabular" style="font-size:1.4rem;margin-top:4px">${esc(
                formatLKR(finForecast.projectedMonthBalance)
              )}</div>
              <div class="xs muted tabular" style="margin-top:4px">
                Daily burn: ${esc(formatLKR(finForecast.dailyBurnRate))}/day${
                  finForecast.topCategory ? ` · Top: ${esc(finForecast.topCategory.name)} (${finForecast.topCategory.sharePct}%)` : ""
                }
              </div>
            </div>

            <div class="inner-tile span-6">
              <div class="xs text-accent" style="font-weight:700">Habit Resilience (30d)</div>
              <div class="small" style="margin-top:4px">
                ${
                  habitIntel.strongest
                    ? `Strongest: <strong>${esc(habitIntel.strongest.name)}</strong> (${habitIntel.strongest.resiliencePct}% · peak on ${esc(
                        habitIntel.strongest.bestWeekday
                      )})`
                    : "Add daily habits to unlock 30-day resilience & weekday intelligence."
                }
              </div>
              ${
                habitIntel.mostAtRisk
                  ? `<div class="xs text-warn" style="margin-top:4px">Watch tonight: ${esc(
                      habitIntel.mostAtRisk.name
                    )} (${habitIntel.mostAtRisk.currentStreak}d streak)</div>`
                  : ""
              }
            </div>

            <div class="inner-tile span-6">
              <div class="xs text-accent" style="font-weight:700">Goal Velocity Forecast</div>
              <div class="small" style="margin-top:4px">
                ${
                  topGoal
                    ? `<strong>${esc(topGoal.title)}</strong> (${topGoal.progress}%) — ${
                        topGoal.status === "overdue"
                          ? "Overdue · update target date or finish strong!"
                          : topGoal.daysLeft !== null
                            ? `Needs ~${topGoal.requiredDailyPct}%/day (${topGoal.daysLeft}d left · ${esc(topGoal.status)})`
                            : "Open target · keep moving steadily!"
                      }`
                    : "All goals completed or none added yet — set your next 2027 milestone!"
                }
              </div>
            </div>
          </div>
        </article>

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
