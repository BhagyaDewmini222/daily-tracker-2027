/**
 * Insights, Predictive Intelligence & Motioned Graphical Analytics View
 * Dark Evil-Purple Witch's Black Cat Design System
 * - Animated SVG Radial Gauges (Momentum, 7-Day Discipline, Energy Shield, Year Orbit)
 * - Interactive 14-Day Momentum Area & Bezier Spline Wave Chart (tap/focus any day!)
 * - Staggered Spring-Grow Weekly Discipline Bars with Peak Highlight
 * - Visual LKR Income vs Expense Flow + Savings Ring + Category Spectrum
 * - Animated Habit Resilience Meters, Goal Velocity Timelines & Mood Color Spectrum
 */

import {
  computeMonthlyAnalytics,
  computeUserLevel,
  computeWeeklyAnalytics,
  computeYearAnalytics,
  getDaySummary,
} from "../domain/algorithms.js";
import { computeFullIntelligenceSnapshot } from "../domain/intelligence.js";
import { addDays, formatMonthTitle, formatShortDate } from "../utils/date.js";
import { esc, formatLKR } from "../utils/format.js";
import { icon } from "./icons.js";

const GAUGE_R = 34;
const GAUGE_CIRC = +(2 * Math.PI * GAUGE_R).toFixed(2);

const MOOD_COLORS = {
  Happy: "#34d399",
  Calm: "#60a5fa",
  Motivated: "#c084fc",
  Neutral: "#a78bfa",
  Tired: "#fbbf24",
  Stressed: "#fb7185",
  Sad: "#f43f5e",
};

const CAT_PALETTE = ["#c084fc", "#e879f9", "#fbbf24", "#38bdf8", "#34d399", "#fb7185"];

/**
 * Pure 14-day daily performance series builder for the animated Insights SVG Wave Chart.
 */
export function buildInsightsSeries(state, todayStr, daysCount = 14) {
  const count = Math.max(7, Math.min(30, Number(daysCount) || 14));
  const series = [];
  for (let i = count - 1; i >= 0; i--) {
    const dk = addDays(todayStr, -i);
    const sum = getDaySummary(state, dk, todayStr);
    const dt = new Date(`${dk}T00:00:00`);
    const weekday = Number.isNaN(dt.getTime())
      ? ""
      : dt.toLocaleDateString(undefined, { weekday: "short" });
    const dayNum = dk.slice(8, 10);
    series.push({
      dateKey: dk,
      weekday,
      dayNum,
      shortLabel: `${weekday} ${Number(dayNum)}`,
      percent: sum.percent,
      completed: sum.completed,
      total: sum.total,
      water: sum.water,
      mood: sum.mood || "",
    });
  }
  return series;
}

/**
 * Builds smooth cubic Bezier SVG path & area fill polygon from an array of `{ x, y }` points.
 */
function buildSmoothSplinePaths(points, baselineY) {
  if (!points.length) return { line: "", area: "" };
  if (points.length === 1) {
    const p = points[0];
    return {
      line: `M ${p.x.toFixed(1)} ${p.y.toFixed(1)}`,
      area: `M ${p.x.toFixed(1)} ${baselineY} L ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${p.x.toFixed(1)} ${baselineY} Z`,
    };
  }
  let line = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = Math.min(baselineY, Math.max(12, p1.y + (p2.y - p0.y) / 6));
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.min(baselineY, Math.max(12, p2.y - (p3.y - p1.y) / 6));
    line += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  const first = points[0];
  const last = points[points.length - 1];
  const area = `${line} L ${last.x.toFixed(1)} ${baselineY} L ${first.x.toFixed(1)} ${baselineY} Z`;
  return { line, area };
}

function renderRadialGauge({ id, label, valueText, subText, percent, strokeColor, badgeHtml = "", delayMs = 0 }) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const offset = +(GAUGE_CIRC * (1 - clamped / 100)).toFixed(2);
  return `
    <article class="card span-3 insights-gauge-card" style="--ins-delay:${delayMs}ms">
      <div class="insights-gauge-top">
        <span class="xs muted" style="font-weight:700;letter-spacing:0.04em;text-transform:uppercase">${esc(label)}</span>
        ${badgeHtml}
      </div>
      <div class="insights-gauge-wrap">
        <svg class="insights-ring-svg" viewBox="0 0 88 88" width="88" height="88" aria-hidden="true">
          <defs>
            <linearGradient id="insGrad_${esc(id)}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="${strokeColor}"/>
              <stop offset="100%" stop-color="#e879f9"/>
            </linearGradient>
          </defs>
          <circle class="insights-ring-track" cx="44" cy="44" r="${GAUGE_R}"/>
          <circle
            class="insights-ring-fill"
            cx="44"
            cy="44"
            r="${GAUGE_R}"
            stroke="url(#insGrad_${esc(id)})"
            stroke-dasharray="${GAUGE_CIRC}"
            style="--ring-circ:${GAUGE_CIRC};--ring-offset:${offset}"
          />
        </svg>
        <div class="insights-ring-center">
          <strong class="tabular">${esc(valueText)}</strong>
        </div>
      </div>
      <div class="xs muted insights-gauge-sub">${esc(subText)}</div>
    </article>
  `;
}

export function renderProgressView(container, store) {
  const { state, ui } = store;
  const targetYear = state.profile.targetYear || 2027;
  const weekly = computeWeeklyAnalytics(state, ui.today);
  const yearly = computeYearAnalytics(state, ui.today, targetYear);
  const monthly = computeMonthlyAnalytics(state, ui.progressMonthYear, ui.progressMonthIndex, ui.today);
  const levelInfo = computeUserLevel(state);
  const intel = computeFullIntelligenceSnapshot(state, ui, new Date());
  const { momentum, burnout, habits: habitIntel, goals: goalForecasts, finance: finForecast } = intel;

  const series14 = buildInsightsSeries(state, ui.today, 14);
  const peakDay = series14.reduce((best, d) => (d.percent > best.percent ? d : best), series14[0]);
  const todayNode = series14[series14.length - 1];

  // SVG Wave Chart geometry (14 points cleanly mapped inside 560x180)
  const W = 560;
  const H = 180;
  const padL = 24;
  const padR = 24;
  const padT = 22;
  const padB = 30;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;
  const baseLineY = padT + chartH;

  const wavePoints = series14.map((d, idx) => {
    const x = padL + (idx / Math.max(1, series14.length - 1)) * chartW;
    const y = baseLineY - (Math.max(0, Math.min(100, d.percent)) / 100) * chartH;
    return { ...d, idx, x, y };
  });
  const spline = buildSmoothSplinePaths(wavePoints, baseLineY);
  const avgLineY = baseLineY - (Math.max(0, Math.min(100, weekly.avgPercent)) / 100) * chartH;

  const energyScore =
    burnout.level === "high" ? 28 : burnout.level === "moderate" ? 62 : 94;
  const energyColor =
    burnout.level === "high"
      ? "#f43f5e"
      : burnout.level === "moderate"
        ? "#fbbf24"
        : "#34d399";

  const trendText =
    momentum.trend === "rising"
      ? `↗ +${momentum.trendDelta}% vs prior wk`
      : momentum.trend === "dip"
        ? `↘ ${momentum.trendDelta}% vs prior wk`
        : "→ Steady rhythm";

  // Finance visual scale (Income vs Expense from 0 on shared scale)
  const finMonth = finForecast;
  const curMonthIncome = (state.transactions || [])
    .filter((t) => t.type === "income" && String(t.date || "").startsWith(ui.today.slice(0, 7)))
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const curMonthExpense = (state.transactions || [])
    .filter((t) => t.type === "expense" && String(t.date || "").startsWith(ui.today.slice(0, 7)))
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const maxFinBar = Math.max(1, curMonthIncome, curMonthExpense);
  const incBarPct = Math.round((curMonthIncome / maxFinBar) * 100);
  const expBarPct = Math.round((curMonthExpense / maxFinBar) * 100);
  const savingsClamped = Math.max(0, Math.min(100, Number(finMonth.savingsRate) || 0));

  // Expense categories this month for visual spectrum bar
  const catTotalsMap = new Map();
  for (const t of state.transactions || []) {
    if (t.type !== "expense" || !String(t.date || "").startsWith(ui.today.slice(0, 7))) continue;
    const cat = t.category || "Other";
    catTotalsMap.set(cat, (catTotalsMap.get(cat) || 0) + (Number(t.amount) || 0));
  }
  const catSlices = [...catTotalsMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, amount], idx) => ({
      name,
      amount,
      share: curMonthExpense > 0 ? Math.round((amount / curMonthExpense) * 100) : 0,
      color: CAT_PALETTE[idx % CAT_PALETTE.length],
    }));

  const habitRows = (habitIntel.list || []).slice(0, 5);
  const activeGoals = goalForecasts.filter((g) => g.status !== "completed").slice(0, 4);
  const moodEntries = Object.entries(monthly.moodCounts).sort((a, b) => b[1] - a[1]);
  const totalMoodsInMonth = moodEntries.reduce((s, [, c]) => s + c, 0);
  const peakWeekVal = Math.max(1, ...weekly.days.map((d) => d.percent));

  container.innerHTML = `
    <div class="stack insights-motion-root">
      <div class="page-header">
        <div>
          <h1 class="page-title">Insights &amp; Intelligence</h1>
          <p class="small muted" style="margin:0">Level ${levelInfo.level} · ${esc(levelInfo.rank)} (${levelInfo.xp.toLocaleString()} XP)</p>
        </div>
        <span class="pill tabular">${icon("Flame", 14)} Streak: ${weekly.dailyStreak}d</span>
      </div>

      <!-- 1. Animated SVG Radial Gauge Deck -->
      <div class="bento-grid">
        ${renderRadialGauge({
          id: "momentum",
          label: "Momentum",
          valueText: `${momentum.momentumScore}`,
          subText: trendText,
          percent: momentum.momentumScore,
          strokeColor: "#a855f7",
          badgeHtml: `<span class="momentum-grade-badge grade-${esc(momentum.grade.toLowerCase())}">${esc(momentum.grade)}</span>`,
          delayMs: 0,
        })}

        ${renderRadialGauge({
          id: "weekly",
          label: "7-Day Focus",
          valueText: `${weekly.avgPercent}%`,
          subText: `${weekly.activeDays}/7 active · ${weekly.tasksCompleted} tasks`,
          percent: weekly.avgPercent,
          strokeColor: "#c084fc",
          delayMs: 70,
        })}

        ${renderRadialGauge({
          id: "energy",
          label: "Energy Shield",
          valueText: burnout.level === "high" ? "High" : burnout.level === "moderate" ? "Mid" : "Calm",
          subText: `${burnout.level} burnout risk`,
          percent: energyScore,
          strokeColor: energyColor,
          delayMs: 140,
        })}

        ${renderRadialGauge({
          id: "year",
          label: `${targetYear} Orbit`,
          valueText: `${yearly.yearPercent}%`,
          subText: `Day ${yearly.currentDay}/${yearly.totalDays} · ${yearly.daysLeft}d left`,
          percent: yearly.yearPercent,
          strokeColor: "#fbbf24",
          delayMs: 210,
        })}

        <!-- 2. Interactive 14-Day Momentum Wave Chart -->
        <article class="card span-12">
          <div class="card-head">
            <div class="card-head-left">
              <span class="card-icon-badge">${icon("Sparkle", 18)}</span>
              <div>
                <h2 class="card-title">Luka Predictive Intelligence · 14-Day Momentum Wave</h2>
                <p class="card-sub">Tap or focus any glowing node to inspect that day's rituals, water &amp; mood</p>
              </div>
            </div>
            <span class="badge ${momentum.trend === "rising" ? "badge-ok" : momentum.trend === "dip" ? "badge-warn" : ""} tabular">${esc(
              trendText
            )}</span>
          </div>

          <figure data-picture class="insights-wave-figure" aria-label="14-day daily completion percentage wave chart">
            <div class="insights-inspector-strip" id="insightsDayInspector" aria-live="polite">
              <span class="xs text-accent" style="font-weight:700">✦ ${esc(formatShortDate(todayNode.dateKey))} (Today)</span>
              <span class="xs tabular"><strong>${todayNode.percent}%</strong> done (${todayNode.completed}/${todayNode.total} rituals)</span>
              <span class="xs muted tabular">💧 ${todayNode.water} glasses${todayNode.mood ? ` · ${esc(todayNode.mood)}` : ""}</span>
            </div>

            <div class="insights-wave-shell">
              <svg class="insights-wave-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="14-day completion wave from ${esc(
                series14[0].dateKey
              )} to ${esc(todayNode.dateKey)}">
                <defs>
                  <linearGradient id="insWaveStroke" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stop-color="#7c3aed"/>
                    <stop offset="55%" stop-color="#c084fc"/>
                    <stop offset="100%" stop-color="#e879f9"/>
                  </linearGradient>
                  <linearGradient id="insWaveArea" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stop-color="#a855f7" stop-opacity="0.44"/>
                    <stop offset="100%" stop-color="#2e1065" stop-opacity="0.02"/>
                  </linearGradient>
                </defs>

                <!-- Quiet horizontal reference lines (0%, 50%, 100%) -->
                <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" class="insights-grid-line"/>
                <line x1="${padL}" y1="${padT + chartH / 2}" x2="${W - padR}" y2="${padT + chartH / 2}" class="insights-grid-line"/>
                <line x1="${padL}" y1="${baseLineY}" x2="${W - padR}" y2="${baseLineY}" class="insights-grid-line strong"/>

                <text x="${padL - 4}" y="${padT + 3}" text-anchor="end" class="insights-axis-lbl">100</text>
                <text x="${padL - 4}" y="${padT + chartH / 2 + 3}" text-anchor="end" class="insights-axis-lbl">50</text>
                <text x="${padL - 4}" y="${baseLineY + 3}" text-anchor="end" class="insights-axis-lbl">0</text>

                <!-- 7-Day Average Reference Line -->
                <line x1="${padL}" y1="${avgLineY.toFixed(1)}" x2="${W - padR}" y2="${avgLineY.toFixed(1)}" class="insights-avg-line"/>
                <text x="${W - padR}" y="${Math.max(14, avgLineY - 4).toFixed(1)}" text-anchor="end" class="insights-avg-lbl">7d avg ${weekly.avgPercent}%</text>

                <!-- Glowing Area Fill & Animated Draw-In Spline -->
                <path class="insights-wave-area" d="${spline.area}" fill="url(#insWaveArea)"/>
                <path class="insights-wave-line" d="${spline.line}" fill="none" stroke="url(#insWaveStroke)" stroke-width="2.8" stroke-linecap="round"/>

                <!-- Interactive Data Nodes -->
                ${wavePoints
                  .map((p, idx) => {
                    const isPeak = peakDay.percent > 0 && p.dateKey === peakDay.dateKey;
                    const isLast = idx === wavePoints.length - 1;
                    const showXLabel = idx % 2 === 0 || isLast;
                    return `
                      <g class="insights-node-group ${isLast ? "is-selected" : ""} ${isPeak ? "is-peak" : ""}"
                         tabindex="0"
                         role="button"
                         data-wave-idx="${idx}"
                         aria-label="${esc(formatShortDate(p.dateKey))}: ${p.percent}% completed (${p.completed}/${p.total} tasks)">
                        ${isPeak ? `<circle class="insights-peak-pulse" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="10"/>` : ""}
                        <circle class="insights-node-hit" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="14" fill="transparent"/>
                        <circle class="insights-node-dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${isPeak || isLast ? 4.8 : 3.6}"/>
                        ${
                          isPeak
                            ? `<text x="${p.x.toFixed(1)}" y="${Math.max(13, p.y - 9).toFixed(1)}" text-anchor="middle" class="insights-peak-lbl">★ ${p.percent}%</text>`
                            : ""
                        }
                        ${
                          showXLabel
                            ? `<text x="${p.x.toFixed(1)}" y="${H - 8}" text-anchor="middle" class="insights-axis-lbl">${esc(
                                p.dayNum
                              )}</text>`
                            : ""
                        }
                      </g>
                    `;
                  })
                  .join("")}
              </svg>
            </div>
            <figcaption class="xs muted" style="margin-top:8px">
              ${esc(burnout.recommendation)}${
                peakDay.percent > 0
                  ? ` · 14-day peak: ${esc(formatShortDate(peakDay.dateKey))} (${peakDay.percent}%).`
                  : ""
              }
            </figcaption>
          </figure>
        </article>

        <!-- 3. Staggered Motion Weekly Discipline Bars -->
        <article class="card span-7">
          <div class="card-head">
            <div class="card-head-left">
              <span class="card-icon-badge">${icon("Progress", 18)}</span>
              <div>
                <h2 class="card-title">Weekly Discipline Bars</h2>
                <p class="card-sub">Last 7 days checklist completion · golden highlight marks your peak day</p>
              </div>
            </div>
            <span class="pill tabular">${weekly.tasksCompleted} done</span>
          </div>

          <figure data-picture class="insights-bars-figure" aria-label="Last 7 days completion bar chart">
            <div class="bar-chart insights-animated-bars">
              ${weekly.days
                .map((d, idx) => {
                  const isPeak = d.percent > 0 && d.percent === peakWeekVal;
                  return `
                    <div class="bar-col insights-bar-col ${isPeak ? "is-peak-bar" : ""}" style="--bar-i:${idx}" title="${esc(
                    d.dateKey
                  )}: ${d.completed}/${d.total} (${d.percent}%)">
                      <span class="xs ${isPeak ? "text-warn" : "muted"} tabular" style="font-weight:${isPeak ? "700" : "500"}">${
                    d.percent
                  }%</span>
                      <div class="bar-track">
                        <div class="bar-fill insights-bar-fill" style="--bar-h:${Math.max(6, d.percent)}%"></div>
                      </div>
                      <span class="xs muted">${esc(d.weekday)}</span>
                    </div>`;
                })
                .join("")}
            </div>
          </figure>
        </article>

        <!-- 4. Visual LKR Cashflow & Savings Gauge -->
        <article class="card span-5">
          <div class="card-head">
            <div class="card-head-left">
              <span class="card-icon-badge" style="color:var(--status-success)">${icon("Money", 17)}</span>
              <div>
                <h2 class="card-title">LKR Cashflow Graphic</h2>
                <p class="card-sub">This month's income vs spend &amp; projected month-end balance</p>
              </div>
            </div>
            <span class="badge ${savingsClamped >= 20 ? "badge-ok" : "badge-warn"} tabular">${savingsClamped}% saved</span>
          </div>

          <div class="stack-sm">
            <div class="insights-flow-row">
              <div class="row xs">
                <span class="text-ok" style="font-weight:700">Income</span>
                <strong class="tabular text-ok">${esc(formatLKR(curMonthIncome))}</strong>
              </div>
              <div class="insights-meter-track">
                <div class="insights-meter-fill flow-income" style="--fill-w:${curMonthIncome > 0 ? Math.max(6, incBarPct) : 0}%"></div>
              </div>
            </div>

            <div class="insights-flow-row">
              <div class="row xs">
                <span class="text-danger" style="font-weight:700">Expenses</span>
                <strong class="tabular text-danger">${esc(formatLKR(curMonthExpense))}</strong>
              </div>
              <div class="insights-meter-track">
                <div class="insights-meter-fill flow-expense" style="--fill-w:${curMonthExpense > 0 ? Math.max(6, expBarPct) : 0}%"></div>
              </div>
            </div>

            <div class="inner-tile" style="padding:10px 12px">
              <div class="row xs">
                <span class="muted">Month-End LKR Forecast</span>
                <strong class="tabular text-accent">${esc(formatLKR(finForecast.projectedMonthBalance))}</strong>
              </div>
              <div class="xs muted tabular" style="margin-top:4px">
                Daily burn: ${esc(formatLKR(finForecast.dailyBurnRate))}/day
              </div>
            </div>

            ${
              catSlices.length
                ? `<div>
                    <div class="xs muted" style="margin-bottom:5px">Spending category spectrum</div>
                    <div class="insights-spectrum-bar" aria-label="Expense category proportions">
                      ${catSlices
                        .map(
                          (c, idx) =>
                            `<span class="insights-spectrum-seg" style="--seg-w:${Math.max(5, c.share)}%;--seg-c:${c.color};--seg-i:${idx}" title="${esc(
                              c.name
                            )}: ${esc(formatLKR(c.amount))} (${c.share}%)"></span>`
                        )
                        .join("")}
                    </div>
                    <div class="actions" style="margin-top:7px;gap:6px">
                      ${catSlices
                        .map(
                          (c) =>
                            `<span class="xs muted tabular" style="display:inline-flex;align-items:center;gap:4px">
                              <i style="width:7px;height:7px;border-radius:50%;background:${c.color};display:inline-block"></i>
                              ${esc(c.name)} ${c.share}%
                            </span>`
                        )
                        .join("")}
                    </div>
                  </div>`
                : `<div class="xs muted">Log income or expenses in Money to unlock your animated LKR spectrum.</div>`
            }
          </div>
        </article>

        <!-- 5. Animated Habit Resilience (30d) -->
        <article class="card span-6">
          <div class="card-head">
            <div class="card-head-left">
              <span class="card-icon-badge" style="color:var(--status-warn)">${icon("Flame", 17)}</span>
              <div>
                <h2 class="card-title">Habit Resilience (30d)</h2>
                <p class="card-sub">Consistency strength &amp; peak weekday per habit</p>
              </div>
            </div>
          </div>

          ${
            habitRows.length
              ? `<div class="stack-sm">
                  ${habitRows
                    .map(
                      (h, idx) => `
                      <div class="insights-habit-row" style="--row-i:${idx}">
                        <div class="row xs" style="margin-bottom:4px">
                          <strong style="color:var(--text-primary)">${esc(h.name)}</strong>
                          <span class="tabular text-accent">${h.resiliencePct}% · 🔥 ${h.currentStreak}d · Peak ${esc(
                        h.bestWeekday
                      )}</span>
                        </div>
                        <div class="insights-meter-track">
                          <div class="insights-meter-fill flow-habit" style="--fill-w:${Math.max(4, h.resiliencePct)}%"></div>
                        </div>
                      </div>`
                    )
                    .join("")}
                  ${
                    habitIntel.mostAtRisk
                      ? `<div class="inner-tile xs text-warn" style="padding:8px 10px;border-color:rgba(251,191,36,0.45)">
                          ⚠ Save tonight: <strong>${esc(habitIntel.mostAtRisk.name)}</strong> (${habitIntel.mostAtRisk.currentStreak}d streak at risk!)
                        </div>`
                      : ""
                  }
                </div>`
              : `<div class="inner-tile small muted">Add daily habits to see 30-day resilience meters &amp; weekday strength!</div>`
          }
        </article>

        <!-- 6. Animated Goal Velocity Forecast -->
        <article class="card span-6">
          <div class="card-head">
            <div class="card-head-left">
              <span class="card-icon-badge">${icon("Goals", 17)}</span>
              <div>
                <h2 class="card-title">Goal Velocity Timelines</h2>
                <p class="card-sub">Live pace required to hit your 2027 milestones on time</p>
              </div>
            </div>
          </div>

          ${
            activeGoals.length
              ? `<div class="stack-sm">
                  ${activeGoals
                    .map((g, idx) => {
                      const paceBadge =
                        g.status === "overdue"
                          ? `<span class="badge badge-danger">Overdue</span>`
                          : g.status === "urgent"
                            ? `<span class="badge badge-warn">Boost ~${g.requiredDailyPct}%/d</span>`
                            : g.daysLeft !== null
                              ? `<span class="badge badge-ok tabular">${g.daysLeft}d left</span>`
                              : `<span class="badge">Open</span>`;
                      return `
                        <div class="insights-habit-row" style="--row-i:${idx}">
                          <div class="row xs" style="margin-bottom:5px;gap:6px">
                            <strong style="color:var(--text-primary);overflow-wrap:anywhere">${esc(g.title)}</strong>
                            <div class="actions" style="gap:5px;flex-shrink:0">
                              <span class="tabular text-accent" style="font-weight:700">${g.progress}%</span>
                              ${paceBadge}
                            </div>
                          </div>
                          <div class="insights-meter-track">
                            <div class="insights-meter-fill ${
                              g.status === "overdue" ? "flow-expense" : "flow-goal"
                            }" style="--fill-w:${Math.max(4, g.progress)}%"></div>
                          </div>
                        </div>`;
                    })
                    .join("")}
                </div>`
              : `<div class="inner-tile small muted">All goals completed or none added yet — set your next 2027 milestone!</div>`
          }
        </article>

        <!-- 7. Monthly Summary & Mood Color Spectrum -->
        <article class="card span-12">
          <div class="card-head">
            <div class="card-head-left">
              <span class="card-icon-badge">${icon("Calendar", 17)}</span>
              <div>
                <h2 class="card-title">Monthly Summary &amp; Mood Spectrum</h2>
                <p class="card-sub">Per-month consistency, best day spotlight, and emotional color balance</p>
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
              <div class="stat-value tabular" style="font-size:1.5rem;margin-top:4px">${monthly.activeDays} / ${monthly.totalDaysInMonth}</div>
              <div class="insights-meter-track" style="margin-top:8px">
                <div class="insights-meter-fill flow-habit" style="--fill-w:${Math.round(
                  (monthly.activeDays / Math.max(1, monthly.totalDaysInMonth)) * 100
                )}%"></div>
              </div>
            </div>
            <div class="inner-tile span-4">
              <div class="xs muted">Avg completion (active days)</div>
              <div class="stat-value tabular" style="font-size:1.5rem;margin-top:4px">${monthly.avgActivePercent}%</div>
              <div class="insights-meter-track" style="margin-top:8px">
                <div class="insights-meter-fill flow-goal" style="--fill-w:${monthly.avgActivePercent}%"></div>
              </div>
            </div>
            <div class="inner-tile span-4">
              <div class="xs muted">Tasks completed in month</div>
              <div class="stat-value tabular" style="font-size:1.5rem;margin-top:4px">${monthly.totalCompleted}</div>
              <div class="xs muted" style="margin-top:6px">
                ${
                  monthly.bestDay
                    ? `★ Best: ${esc(formatShortDate(monthly.bestDay.dateKey))} (${monthly.bestDay.percent}%)`
                    : "Start ticking tasks to unlock your best day!"
                }
              </div>
            </div>
          </div>

          ${
            moodEntries.length && totalMoodsInMonth > 0
              ? `<div style="margin-top:14px">
                  <div class="xs muted" style="margin-bottom:6px">Emotional Color Spectrum (${totalMoodsInMonth} logged days)</div>
                  <div class="insights-spectrum-bar">
                    ${moodEntries
                      .map(([m, c], idx) => {
                        const pct = Math.round((c / totalMoodsInMonth) * 100);
                        const color = MOOD_COLORS[m] || "#c084fc";
                        return `<span class="insights-spectrum-seg" style="--seg-w:${Math.max(6, pct)}%;--seg-c:${color};--seg-i:${idx}" title="${esc(
                          m
                        )}: ${c} day${c === 1 ? "" : "s"} (${pct}%)"></span>`;
                      })
                      .join("")}
                  </div>
                  <div class="actions" style="margin-top:9px;gap:6px">
                    ${moodEntries
                      .map(([m, c]) => {
                        const color = MOOD_COLORS[m] || "#c084fc";
                        return `<span class="pill tabular" style="border-color:${color}55">
                          <i style="width:8px;height:8px;border-radius:50%;background:${color};display:inline-block"></i>
                          ${esc(m)}: ${c}
                        </span>`;
                      })
                      .join("")}
                  </div>
                </div>`
              : `<p class="xs muted" style="margin:12px 0 0">Log your mood on Home or Mood tab to paint this month's animated emotional spectrum.</p>`
          }
        </article>
      </div>
    </div>
  `;

  // Interactive 14-day Wave Inspector (tap, click, or keyboard focus!)
  const inspectorEl = container.querySelector("#insightsDayInspector");
  const nodeGroups = [...container.querySelectorAll("[data-wave-idx]")];
  const selectWaveDay = (idx) => {
    const d = series14[idx];
    if (!d || !inspectorEl) return;
    nodeGroups.forEach((g) => g.classList.toggle("is-selected", Number(g.dataset.waveIdx) === idx));
    const isToday = d.dateKey === ui.today;
    inspectorEl.innerHTML = `
      <span class="xs text-accent" style="font-weight:700">✦ ${esc(formatShortDate(d.dateKey))}${isToday ? " (Today)" : ""}</span>
      <span class="xs tabular"><strong>${d.percent}%</strong> done (${d.completed}/${d.total} rituals)</span>
      <span class="xs muted tabular">💧 ${d.water} glasses${d.mood ? ` · ${esc(d.mood)}` : ""}</span>
    `;
  };
  nodeGroups.forEach((g) => {
    const idx = Number(g.dataset.waveIdx);
    g.addEventListener("click", () => selectWaveDay(idx));
    g.addEventListener("focus", () => selectWaveDay(idx));
    g.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        selectWaveDay(idx);
      }
    });
  });

  container.querySelector("[data-action='prog-prev-month']")?.addEventListener("click", () => {
    store.shiftProgressMonth(-1);
  });
  container.querySelector("[data-action='prog-next-month']")?.addEventListener("click", () => {
    store.shiftProgressMonth(1);
  });
}
