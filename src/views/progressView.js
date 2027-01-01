/**
 * Insights, Predictive Intelligence & Motioned Graphical Analytics View
 * Remade with Dedicated Mobile-App & Desktop Layouts + Full Motion Choreography
 * - Desktop: Editorial 12-col Command Center (Momentum Wave + 2x2 Gauge Matrix side-by-side)
 * - Mobile: Scannable 2x2 Compact Radial Gauge Deck + Full-Width Touch-Interactive Wave & Bars
 * - Interactive 7D / 14D Momentum Wave Toggle, Tap/Focus Day Inspector, Animated Count-Up,
 *   Staggered Weekly Bars, LKR Dual-Flow + Category Spectrum, Habit Resilience & Mood Spectrum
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

const GAUGE_R = 32;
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
 * Pure daily performance series builder for the animated Insights SVG Wave Chart.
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
    const cp1y = Math.min(baselineY, Math.max(14, p1.y + (p2.y - p0.y) / 6));
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = Math.min(baselineY, Math.max(14, p2.y - (p3.y - p1.y) / 6));
    line += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  const first = points[0];
  const last = points[points.length - 1];
  const area = `${line} L ${last.x.toFixed(1)} ${baselineY} L ${first.x.toFixed(1)} ${baselineY} Z`;
  return { line, area };
}

function renderWaveChartSvg(series, avgPct) {
  const W = 520;
  const H = 184;
  const padL = 30;
  const padR = 18;
  const padT = 24;
  const padB = 30;
  const chartW = W - padL - padR;
  const chartH = H - padT - padB;
  const baseLineY = padT + chartH;

  const peakDay = series.reduce((best, d) => (d.percent > best.percent ? d : best), series[0]);
  const wavePoints = series.map((d, idx) => {
    const x = padL + (idx / Math.max(1, series.length - 1)) * chartW;
    const y = baseLineY - (Math.max(0, Math.min(100, d.percent)) / 100) * chartH;
    return { ...d, idx, x, y };
  });
  const spline = buildSmoothSplinePaths(wavePoints, baseLineY);
  const avgLineY = baseLineY - (Math.max(0, Math.min(100, avgPct)) / 100) * chartH;

  return `
    <svg class="insights-wave-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${
      series.length
    }-day completion momentum wave">
      <defs>
        <linearGradient id="insWaveStroke" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#7c3aed"/>
          <stop offset="52%" stop-color="#c084fc"/>
          <stop offset="100%" stop-color="#f472b6"/>
        </linearGradient>
        <linearGradient id="insWaveArea" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#a855f7" stop-opacity="0.46"/>
          <stop offset="100%" stop-color="#1e0b36" stop-opacity="0.02"/>
        </linearGradient>
      </defs>

      <!-- Subtle Horizontal Grid Rails -->
      <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" class="insights-grid-line"/>
      <line x1="${padL}" y1="${padT + chartH / 2}" x2="${W - padR}" y2="${padT + chartH / 2}" class="insights-grid-line"/>
      <line x1="${padL}" y1="${baseLineY}" x2="${W - padR}" y2="${baseLineY}" class="insights-grid-line strong"/>

      <text x="${padL - 6}" y="${padT + 3}" text-anchor="end" class="insights-axis-lbl">100</text>
      <text x="${padL - 6}" y="${padT + chartH / 2 + 3}" text-anchor="end" class="insights-axis-lbl">50</text>
      <text x="${padL - 6}" y="${baseLineY + 3}" text-anchor="end" class="insights-axis-lbl">0</text>

      <!-- Average Pace Reference Line -->
      <line x1="${padL}" y1="${avgLineY.toFixed(1)}" x2="${W - padR}" y2="${avgLineY.toFixed(1)}" class="insights-avg-line"/>
      <text x="${W - padR}" y="${Math.max(14, avgLineY - 5).toFixed(1)}" text-anchor="end" class="insights-avg-lbl">avg ${avgPct}%</text>

      <!-- Animated Area & Glowing Spline Curve -->
      <path class="insights-wave-area" d="${spline.area}" fill="url(#insWaveArea)"/>
      <path class="insights-wave-line" d="${spline.line}" fill="none" stroke="url(#insWaveStroke)" stroke-width="3" stroke-linecap="round"/>

      <!-- Interactive Nodes (Large Touch Hit Targets) -->
      ${wavePoints
        .map((p, idx) => {
          const isPeak = peakDay.percent > 0 && p.dateKey === peakDay.dateKey;
          const isLast = idx === wavePoints.length - 1;
          const showXLabel = series.length <= 7 || idx % 2 === 0 || isLast;
          const xLbl = series.length <= 7 ? p.weekday : p.dayNum;
          return `
            <g class="insights-node-group ${isLast ? "is-selected" : ""} ${isPeak ? "is-peak" : ""}"
               tabindex="0"
               role="button"
               data-wave-idx="${idx}"
               aria-label="${esc(formatShortDate(p.dateKey))}: ${p.percent}% completed (${p.completed}/${p.total} rituals)">
              ${isPeak ? `<circle class="insights-peak-pulse" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="10"/>` : ""}
              <circle class="insights-node-hit" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="16" fill="transparent"/>
              <circle class="insights-node-dot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${isPeak || isLast ? 5 : 3.8}"/>
              ${
                isPeak
                  ? `<text x="${p.x.toFixed(1)}" y="${Math.max(13, p.y - 10).toFixed(1)}" text-anchor="middle" class="insights-peak-lbl">★ ${p.percent}%</text>`
                  : ""
              }
              ${
                showXLabel
                  ? `<text x="${p.x.toFixed(1)}" y="${H - 8}" text-anchor="middle" class="insights-axis-lbl">${esc(xLbl)}</text>`
                  : ""
              }
            </g>
          `;
        })
        .join("")}
    </svg>
  `;
}

function renderKpiRingTile({
  id,
  label,
  valueText,
  countTarget = null,
  countSuffix = "",
  subText,
  percent,
  strokeStart,
  strokeEnd = "#e879f9",
  badgeHtml = "",
  delayMs = 0,
}) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const offset = +(GAUGE_CIRC * (1 - clamped / 100)).toFixed(2);
  return `
    <div class="ins-kpi-tile" style="--ins-delay:${delayMs}ms">
      <div class="ins-kpi-head">
        <span class="ins-kpi-label">${esc(label)}</span>
        ${badgeHtml}
      </div>
      <div class="ins-kpi-body">
        <div class="insights-gauge-wrap">
          <svg class="insights-ring-svg" viewBox="0 0 80 80" width="76" height="76" aria-hidden="true">
            <defs>
              <linearGradient id="insGrad_${esc(id)}" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="${strokeStart}"/>
                <stop offset="100%" stop-color="${strokeEnd}"/>
              </linearGradient>
            </defs>
            <circle class="insights-ring-track" cx="40" cy="40" r="${GAUGE_R}"/>
            <circle
              class="insights-ring-fill"
              cx="40"
              cy="40"
              r="${GAUGE_R}"
              stroke="url(#insGrad_${esc(id)})"
              stroke-dasharray="${GAUGE_CIRC}"
              style="--ring-circ:${GAUGE_CIRC};--ring-offset:${offset}"
            />
          </svg>
          <div class="insights-ring-center">
            <strong class="tabular" ${
              countTarget !== null ? `data-count-to="${countTarget}" data-count-suffix="${esc(countSuffix)}"` : ""
            }>${esc(valueText)}</strong>
          </div>
        </div>
        <div class="ins-kpi-sub">${esc(subText)}</div>
      </div>
    </div>
  `;
}

function animateKpiCounters(container) {
  if (typeof window === "undefined" || typeof requestAnimationFrame !== "function") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
  const els = [...container.querySelectorAll("[data-count-to]")];
  if (!els.length) return;
  const start = performance.now();
  const dur = 680;
  const tick = (now) => {
    const t = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - t, 3);
    for (const el of els) {
      const target = Number(el.dataset.countTo) || 0;
      const suffix = el.dataset.countSuffix || "";
      el.textContent = `${Math.round(target * eased)}${suffix}`;
    }
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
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

  let activeWindowDays = ui.insightsWindowDays === 7 ? 7 : 14;
  const series14 = buildInsightsSeries(state, ui.today, 14);
  const series7 = series14.slice(-7);
  let activeSeries = activeWindowDays === 7 ? series7 : series14;
  const todayNode = activeSeries[activeSeries.length - 1];
  const peakDay14 = series14.reduce((best, d) => (d.percent > best.percent ? d : best), series14[0]);

  const energyScore =
    burnout.level === "high" ? 28 : burnout.level === "moderate" ? 64 : 94;
  const energyColor =
    burnout.level === "high"
      ? "#f43f5e"
      : burnout.level === "moderate"
        ? "#fbbf24"
        : "#34d399";

  const trendText =
    momentum.trend === "rising"
      ? `↗ +${momentum.trendDelta}%`
      : momentum.trend === "dip"
        ? `↘ ${momentum.trendDelta}%`
        : "→ Steady";

  // Finance visual comparison (same zero-origin scale!)
  const curMonthPrefix = ui.today.slice(0, 7);
  const curMonthIncome = (state.transactions || [])
    .filter((t) => t.type === "income" && String(t.date || "").startsWith(curMonthPrefix))
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const curMonthExpense = (state.transactions || [])
    .filter((t) => t.type === "expense" && String(t.date || "").startsWith(curMonthPrefix))
    .reduce((sum, t) => sum + (Number(t.amount) || 0), 0);
  const maxFinBar = Math.max(1, curMonthIncome, curMonthExpense);
  const incBarPct = Math.round((curMonthIncome / maxFinBar) * 100);
  const expBarPct = Math.round((curMonthExpense / maxFinBar) * 100);
  const savingsClamped = Math.max(0, Math.min(100, Number(finForecast.savingsRate) || 0));

  const catTotalsMap = new Map();
  for (const t of state.transactions || []) {
    if (t.type !== "expense" || !String(t.date || "").startsWith(curMonthPrefix)) continue;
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
  const bestWeekDay = weekly.days.reduce((b, d) => (d.percent > b.percent ? d : b), weekly.days[0]);

  container.innerHTML = `
    <div class="stack ins-page-root">
      <!-- Page Header -->
      <div class="page-header ins-page-header">
        <div style="min-width:0">
          <h1 class="page-title">Insights &amp; Intelligence</h1>
          <p class="small muted" style="margin:0">Level ${levelInfo.level} · ${esc(levelInfo.rank)} (${levelInfo.xp.toLocaleString()} XP)</p>
        </div>
        <div class="actions" style="gap:6px;flex-shrink:0">
          <span class="pill tabular">${icon("Flame", 14)} ${weekly.dailyStreak}d streak</span>
          <span class="momentum-grade-badge grade-${esc(momentum.grade.toLowerCase())}" title="14-day Momentum Grade">${esc(
            momentum.grade
          )}</span>
        </div>
      </div>

      <!-- SECTION 1: Hero Layout (Mobile: 2x2 KPI Deck on top -> Full Wave; Desktop: Wave Left + 2x2 Deck Right) -->
      <div class="ins-hero-layout">
        <!-- 2x2 Unified Animated Radial Gauge Deck (NO cramped corner branch overlaps!) -->
        <article class="card ins-kpi-deck-card">
          <div class="card-head ins-compact-head">
            <div class="card-head-left">
              <span class="card-icon-badge">${icon("Sparkle", 16)}</span>
              <div>
                <h2 class="card-title">Vital Pulse</h2>
                <p class="card-sub">Live 2027 discipline &amp; energy rings</p>
              </div>
            </div>
            <span class="badge ${momentum.trend === "rising" ? "badge-ok" : momentum.trend === "dip" ? "badge-warn" : ""} tabular">${esc(
              trendText
            )}</span>
          </div>

          <div class="ins-kpi-grid">
            ${renderKpiRingTile({
              id: "momentum",
              label: "Momentum",
              valueText: `${momentum.momentumScore}`,
              countTarget: momentum.momentumScore,
              subText: `Grade ${momentum.grade} · ${trendText}`,
              percent: momentum.momentumScore,
              strokeStart: "#9333ea",
              strokeEnd: "#e879f9",
              delayMs: 0,
            })}

            ${renderKpiRingTile({
              id: "weekly",
              label: "7-Day Focus",
              valueText: `${weekly.avgPercent}%`,
              countTarget: weekly.avgPercent,
              countSuffix: "%",
              subText: `${weekly.activeDays}/7 days · ${weekly.tasksCompleted} done`,
              percent: weekly.avgPercent,
              strokeStart: "#c084fc",
              strokeEnd: "#fbbf24",
              delayMs: 65,
            })}

            ${renderKpiRingTile({
              id: "energy",
              label: "Energy",
              valueText: burnout.level === "high" ? "High" : burnout.level === "moderate" ? "Mid" : "Calm",
              subText: `${burnout.level} burnout risk`,
              percent: energyScore,
              strokeStart: energyColor,
              strokeEnd: "#c084fc",
              delayMs: 130,
            })}

            ${renderKpiRingTile({
              id: "year",
              label: `${targetYear} Orbit`,
              valueText: `${yearly.yearPercent}%`,
              countTarget: yearly.yearPercent,
              countSuffix: "%",
              subText: `${yearly.daysLeft}d left in ${targetYear}`,
              percent: yearly.yearPercent,
              strokeStart: "#fbbf24",
              strokeEnd: "#f472b6",
              delayMs: 195,
            })}
          </div>
        </article>

        <!-- Interactive 7D / 14D Momentum Wave Card -->
        <article class="card ins-wave-card">
          <div class="card-head ins-compact-head">
            <div class="card-head-left" style="min-width:0">
              <span class="card-icon-badge">${icon("Progress", 17)}</span>
              <div style="min-width:0">
                <h2 class="card-title">Luka Predictive Intelligence</h2>
                <p class="card-sub">Tap any glowing point to inspect rituals, water &amp; mood</p>
              </div>
            </div>
            <div class="ins-seg-toggle" role="group" aria-label="Chart range">
              <button type="button" class="ins-seg-btn ${activeWindowDays === 7 ? "active" : ""}" data-ins-range="7">7D</button>
              <button type="button" class="ins-seg-btn ${activeWindowDays === 14 ? "active" : ""}" data-ins-range="14">14D</button>
            </div>
          </div>

          <figure data-picture class="insights-wave-figure" aria-label="Daily completion momentum wave chart">
            <div class="insights-inspector-strip" id="insightsDayInspector" aria-live="polite">
              <span class="xs text-accent" style="font-weight:700">✦ ${esc(formatShortDate(todayNode.dateKey))} (Today)</span>
              <span class="xs tabular"><strong>${todayNode.percent}%</strong> (${todayNode.completed}/${todayNode.total})</span>
              <span class="xs muted tabular">💧 ${todayNode.water}${todayNode.mood ? ` · ${esc(todayNode.mood)}` : ""}</span>
            </div>

            <div class="insights-wave-shell" id="insightsWaveHost">
              ${renderWaveChartSvg(activeSeries, weekly.avgPercent)}
            </div>

            <figcaption class="xs muted ins-wave-caption">
              ${esc(burnout.recommendation)}${
                peakDay14.percent > 0 ? ` · Peak: ${esc(formatShortDate(peakDay14.dateKey))} (${peakDay14.percent}%).` : ""
              }
            </figcaption>
          </figure>
        </article>
      </div>

      <!-- SECTION 2: Weekly Discipline Bars + LKR Cashflow Graphic -->
      <div class="ins-mid-layout">
        <article class="card ins-perf-card">
          <div class="card-head ins-compact-head">
            <div class="card-head-left" style="min-width:0">
              <span class="card-icon-badge">${icon("Flame", 17)}</span>
              <div style="min-width:0">
                <h2 class="card-title">Weekly Discipline</h2>
                <p class="card-sub">Tap any bar · golden glow marks your peak day</p>
              </div>
            </div>
            <span class="pill tabular" id="insBarSpotlight">${
              bestWeekDay.percent > 0
                ? `★ ${esc(bestWeekDay.weekday)} ${bestWeekDay.percent}%`
                : `${weekly.tasksCompleted} done`
            }</span>
          </div>

          <figure data-picture class="insights-bars-figure" aria-label="Last 7 days completion bar chart">
            <div class="bar-chart insights-animated-bars">
              ${weekly.days
                .map((d, idx) => {
                  const isPeak = d.percent > 0 && d.percent === peakWeekVal;
                  return `
                    <button type="button" class="bar-col insights-bar-col ${isPeak ? "is-peak-bar" : ""}" style="--bar-i:${idx}" data-bar-idx="${idx}" aria-label="${esc(
                    d.dateKey
                  )}: ${d.completed} of ${d.total} tasks (${d.percent}%)">
                      <span class="xs ${isPeak ? "text-warn" : "muted"} tabular" style="font-weight:${isPeak ? "700" : "500"}">${
                    d.percent
                  }%</span>
                      <div class="bar-track ins-bar-track">
                        <div class="bar-fill insights-bar-fill" style="--bar-h:${Math.max(7, d.percent)}%"></div>
                      </div>
                      <span class="xs muted">${esc(d.weekday)}</span>
                    </button>`;
                })
                .join("")}
            </div>
          </figure>
        </article>

        <article class="card ins-perf-card">
          <div class="card-head ins-compact-head">
            <div class="card-head-left" style="min-width:0">
              <span class="card-icon-badge" style="color:var(--status-success)">${icon("Money", 17)}</span>
              <div style="min-width:0">
                <h2 class="card-title">LKR Cashflow</h2>
                <p class="card-sub">Income vs spend &amp; month-end forecast</p>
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

            <div class="inner-tile" style="padding:9px 11px">
              <div class="row xs">
                <span class="muted">Month-End LKR Forecast</span>
                <strong class="tabular text-accent">${esc(formatLKR(finForecast.projectedMonthBalance))}</strong>
              </div>
              <div class="xs muted tabular" style="margin-top:3px">
                Daily burn: ${esc(formatLKR(finForecast.dailyBurnRate))}/day
              </div>
            </div>

            ${
              catSlices.length
                ? `<div>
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
                    <div class="ins-legend-row">
                      ${catSlices
                        .map(
                          (c) =>
                            `<span class="xs muted tabular ins-legend-item">
                              <i style="background:${c.color}"></i>
                              ${esc(c.name)} ${c.share}%
                            </span>`
                        )
                        .join("")}
                    </div>
                  </div>`
                : `<div class="xs muted">Add transactions in Money to paint your live LKR spending spectrum.</div>`
            }
          </div>
        </article>
      </div>

      <!-- SECTION 3: Habit Resilience & Goal Velocity -->
      <div class="ins-split-layout">
        <article class="card ins-perf-card">
          <div class="card-head ins-compact-head">
            <div class="card-head-left" style="min-width:0">
              <span class="card-icon-badge" style="color:var(--status-warn)">${icon("Habits", 17)}</span>
              <div style="min-width:0">
                <h2 class="card-title">Habit Resilience (30d)</h2>
                <p class="card-sub">Consistency meters &amp; strongest weekday</p>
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
                        <div class="row xs" style="margin-bottom:4px;gap:8px">
                          <strong class="ins-truncate" style="color:var(--text-primary)">${esc(h.name)}</strong>
                          <span class="tabular text-accent nowrap">${h.resiliencePct}% · 🔥${h.currentStreak}d · ${esc(
                        h.bestWeekday
                      )}</span>
                        </div>
                        <div class="insights-meter-track">
                          <div class="insights-meter-fill flow-habit" style="--fill-w:${Math.max(5, h.resiliencePct)}%"></div>
                        </div>
                      </div>`
                    )
                    .join("")}
                  ${
                    habitIntel.mostAtRisk
                      ? `<div class="inner-tile xs text-warn" style="padding:8px 10px;border-color:rgba(251,191,36,0.45)">
                          ⚠ Save tonight: <strong>${esc(habitIntel.mostAtRisk.name)}</strong> (${habitIntel.mostAtRisk.currentStreak}d streak)
                        </div>`
                      : ""
                  }
                </div>`
              : `<div class="inner-tile small muted">Add daily habits to unlock 30-day resilience meters &amp; weekday patterns.</div>`
          }
        </article>

        <article class="card ins-perf-card">
          <div class="card-head ins-compact-head">
            <div class="card-head-left" style="min-width:0">
              <span class="card-icon-badge">${icon("Goals", 17)}</span>
              <div style="min-width:0">
                <h2 class="card-title">Goal Velocity</h2>
                <p class="card-sub">Pace required to finish your milestones on time</p>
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
                            ? `<span class="badge badge-warn">~${g.requiredDailyPct}%/d</span>`
                            : g.daysLeft !== null
                              ? `<span class="badge badge-ok tabular">${g.daysLeft}d left</span>`
                              : `<span class="badge">Open</span>`;
                      return `
                        <div class="insights-habit-row" style="--row-i:${idx}">
                          <div class="row xs" style="margin-bottom:5px;gap:8px">
                            <strong class="ins-truncate" style="color:var(--text-primary)">${esc(g.title)}</strong>
                            <div class="actions nowrap" style="gap:5px;flex-shrink:0">
                              <span class="tabular text-accent" style="font-weight:700">${g.progress}%</span>
                              ${paceBadge}
                            </div>
                          </div>
                          <div class="insights-meter-track">
                            <div class="insights-meter-fill ${
                              g.status === "overdue" ? "flow-expense" : "flow-goal"
                            }" style="--fill-w:${Math.max(5, g.progress)}%"></div>
                          </div>
                        </div>`;
                    })
                    .join("")}
                </div>`
              : `<div class="inner-tile small muted">All goals finished or none set yet — plant your next 2027 milestone!</div>`
          }
        </article>
      </div>

      <!-- SECTION 4: Monthly Summary & Emotional Color Spectrum -->
      <article class="card ins-perf-card">
        <div class="card-head ins-compact-head">
          <div class="card-head-left" style="min-width:0">
            <span class="card-icon-badge">${icon("Calendar", 17)}</span>
            <div style="min-width:0">
              <h2 class="card-title">Monthly Summary &amp; Mood</h2>
              <p class="card-sub">Consistency metrics &amp; emotional color balance</p>
            </div>
          </div>
          <div class="actions" style="gap:6px;flex-shrink:0">
            <button type="button" class="icon-btn" data-action="prog-prev-month" aria-label="Previous month">${icon("Back", 16)}</button>
            <span class="pill tabular">${esc(formatMonthTitle(ui.progressMonthYear, ui.progressMonthIndex))}</span>
            <button type="button" class="icon-btn" data-action="prog-next-month" aria-label="Next month">${icon("ChevronRight", 16)}</button>
          </div>
        </div>

        <div class="ins-month-stats-grid">
          <div class="ins-mini-stat">
            <div class="xs muted">Active days</div>
            <div class="ins-mini-val tabular">${monthly.activeDays}<span class="xs muted">/${monthly.totalDaysInMonth}</span></div>
            <div class="insights-meter-track" style="margin-top:6px">
              <div class="insights-meter-fill flow-habit" style="--fill-w:${Math.round(
                (monthly.activeDays / Math.max(1, monthly.totalDaysInMonth)) * 100
              )}%"></div>
            </div>
          </div>

          <div class="ins-mini-stat">
            <div class="xs muted">Avg active</div>
            <div class="ins-mini-val tabular">${monthly.avgActivePercent}%</div>
            <div class="insights-meter-track" style="margin-top:6px">
              <div class="insights-meter-fill flow-goal" style="--fill-w:${monthly.avgActivePercent}%"></div>
            </div>
          </div>

          <div class="ins-mini-stat">
            <div class="xs muted">Tasks done</div>
            <div class="ins-mini-val tabular">${monthly.totalCompleted}</div>
            <div class="xs muted ins-truncate" style="margin-top:5px">
              ${monthly.bestDay ? `★ ${esc(formatShortDate(monthly.bestDay.dateKey))}` : "Keep going!"}
            </div>
          </div>
        </div>

        ${
          moodEntries.length && totalMoodsInMonth > 0
            ? `<div style="margin-top:12px">
                <div class="xs muted" style="margin-bottom:6px">Mood Color Spectrum (${totalMoodsInMonth} logged)</div>
                <div class="insights-spectrum-bar">
                  ${moodEntries
                    .map(([m, c], idx) => {
                      const pct = Math.round((c / totalMoodsInMonth) * 100);
                      const color = MOOD_COLORS[m] || "#c084fc";
                      return `<span class="insights-spectrum-seg" style="--seg-w:${Math.max(6, pct)}%;--seg-c:${color};--seg-i:${idx}" title="${esc(
                        m
                      )}: ${c} (${pct}%)"></span>`;
                    })
                    .join("")}
                </div>
                <div class="ins-legend-row" style="margin-top:8px">
                  ${moodEntries
                    .map(([m, c]) => {
                      const color = MOOD_COLORS[m] || "#c084fc";
                      return `<span class="pill tabular" style="border-color:${color}55;padding:3px 9px;font-size:0.74rem">
                        <i style="width:7px;height:7px;border-radius:50%;background:${color};display:inline-block"></i>
                        ${esc(m)}: ${c}
                      </span>`;
                    })
                    .join("")}
                </div>
              </div>`
            : `<p class="xs muted" style="margin:12px 0 0">Log moods on Home or Mood tab to paint this month's animated emotional spectrum.</p>`
        }
      </article>
    </div>
  `;

  // Bind interactive wave nodes (supports re-binding after 7D/14D toggle)
  const inspectorEl = container.querySelector("#insightsDayInspector");
  const waveHostEl = container.querySelector("#insightsWaveHost");

  const updateInspector = (d) => {
    if (!d || !inspectorEl) return;
    const isToday = d.dateKey === ui.today;
    inspectorEl.innerHTML = `
      <span class="xs text-accent" style="font-weight:700">✦ ${esc(formatShortDate(d.dateKey))}${isToday ? " (Today)" : ""}</span>
      <span class="xs tabular"><strong>${d.percent}%</strong> (${d.completed}/${d.total})</span>
      <span class="xs muted tabular">💧 ${d.water}${d.mood ? ` · ${esc(d.mood)}` : ""}</span>
    `;
  };

  const bindWaveNodes = (series) => {
    const groups = [...container.querySelectorAll("[data-wave-idx]")];
    const selectNode = (idx) => {
      const d = series[idx];
      if (!d) return;
      groups.forEach((g) => g.classList.toggle("is-selected", Number(g.dataset.waveIdx) === idx));
      updateInspector(d);
    };
    groups.forEach((g) => {
      const idx = Number(g.dataset.waveIdx);
      g.addEventListener("click", () => selectNode(idx));
      g.addEventListener("focus", () => selectNode(idx));
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectNode(idx);
        }
      });
    });
  };
  bindWaveNodes(activeSeries);

  // Interactive 7D / 14D Range Switcher (smooth re-draw!)
  container.querySelectorAll("[data-ins-range]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextDays = Number(btn.dataset.insRange) === 7 ? 7 : 14;
      if (nextDays === activeWindowDays) return;
      activeWindowDays = nextDays;
      ui.insightsWindowDays = nextDays;
      activeSeries = nextDays === 7 ? series7 : series14;
      container.querySelectorAll("[data-ins-range]").forEach((b) => {
        b.classList.toggle("active", Number(b.dataset.insRange) === nextDays);
      });
      if (waveHostEl) {
        waveHostEl.innerHTML = renderWaveChartSvg(activeSeries, weekly.avgPercent);
        bindWaveNodes(activeSeries);
      }
      updateInspector(activeSeries[activeSeries.length - 1]);
    });
  });

  // Interactive Weekly Discipline Bar Tap Spotlight
  const barSpotlight = container.querySelector("#insBarSpotlight");
  const barBtns = [...container.querySelectorAll("[data-bar-idx]")];
  barBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const d = weekly.days[Number(btn.dataset.barIdx)];
      if (!d) return;
      barBtns.forEach((b) => b.classList.toggle("is-active-bar", b === btn));
      if (barSpotlight) {
        barSpotlight.textContent = `${d.weekday}: ${d.completed}/${d.total} (${d.percent}%)`;
      }
    });
  });

  container.querySelector("[data-action='prog-prev-month']")?.addEventListener("click", () => {
    store.shiftProgressMonth(-1);
  });
  container.querySelector("[data-action='prog-next-month']")?.addEventListener("click", () => {
    store.shiftProgressMonth(1);
  });

  animateKpiCounters(container);
}
