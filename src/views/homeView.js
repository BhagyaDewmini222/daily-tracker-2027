/**
 * Home Dashboard View — Directly structured on UIs/D1.jpg in Dark Evil-Purple Witch's Black Cat theme:
 * Row 0: Carryover unfinished tasks strip (or non-today date banner)
 * Row 1: Hero Greeting Banner with Affirmation/Focus, Level/XP bar & Witch's Black Cat Window Scene (3 poses)
 * Row 2: Photo / Altar of the Day Polaroid Card (with weather pill)  |  Daily Checklist ("Top priorities")
 * Row 3: Habits Today (2-column ring tiles)                          |  Arcane Score Donut Gauge + Best Streak
 * Row 4: Water / Hydration Cups + This Week Capsules                 |  Mood Faces + This Week Mood Strip
 * Row 5: Live Arcane Analog Clock + Timetable Editor                 |  Coming Up (Next 7 Days)
 */

import {
  computeArcaneScore,
  computeHabitStats,
  computeUserLevel,
  getDaySummary,
  getUnfinishedCarryoverTasks,
  getUpcomingItems,
  getWeeklyHydration,
  getWeeklyMoodStrip,
} from "../domain/algorithms.js";
import { computeFullIntelligenceSnapshot } from "../domain/intelligence.js";
import { TIMETABLE_TEMPLATES, quoteForDate } from "../domain/templates.js";
import {
  daysLeftInYear,
  formatMonthTitle,
  formatReadableDate,
  formatShortDate,
  parseDateKey,
} from "../utils/date.js";
import { esc } from "../utils/format.js";
import {
  compressImageFile,
  loadPhotoFromCache,
} from "../utils/image.js";
import {
  D1_MOOD_FACES,
  icon,
  renderAnalogClockSvg,
  renderBlackCatHeroScene,
  renderCatAvatar,
  renderDefaultAltarArt,
  renderMoodFaceSvg,
  renderWaterCup,
} from "./icons.js";

function timeOfDayGreeting(now = new Date()) {
  const h = now.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function renderTimetableEditor(ui) {
  const templateOpts = Object.entries(TIMETABLE_TEMPLATES)
    .map(([k, v]) => `<option value="${esc(k)}">${esc(v.label)}</option>`)
    .join("");

  const rowsHtml = ui.routineDraft
    .map(
      (r, i) => `
      <div class="routine-edit-card" data-draft-idx="${i}">
        <div class="routine-edit-top">
          <span class="routine-step-num tabular">#${i + 1}</span>
          <button type="button" class="time-trigger-btn tabular" style="flex:1" data-draft-pick-time="${i}" aria-label="Pick time for activity ${
            i + 1
          }">
            ${icon("Clock", 15)}
            <span>${esc(r.time || "Tap to pick time")}</span>
          </button>
          <div class="actions nowrap">
            <button type="button" class="btn small" data-draft-move="-1" title="Move up" ${i === 0 ? "disabled" : ""}>↑</button>
            <button type="button" class="btn small" data-draft-move="1" title="Move down" ${
              i === ui.routineDraft.length - 1 ? "disabled" : ""
            }>↓</button>
            <button type="button" class="btn small danger" data-draft-del aria-label="Remove row">${icon("Close", 13)}</button>
          </div>
        </div>
        <input class="field" data-draft-field="task" placeholder="Activity name (e.g. A/L Study, Workout)…" value="${esc(
          r.task
        )}" aria-label="Activity name">
      </div>`
    )
    .join("");

  return `
    <div class="card span-12" id="timetableEditorCard">
      <div class="card-head">
        <div class="card-head-left">
          <span class="card-icon-badge">${icon("Clock", 18)}</span>
          <div>
            <h2 class="card-title">Edit Daily Timetable</h2>
            <p class="card-sub">Load a preset or customize your daily ritual blocks</p>
          </div>
        </div>
        <button type="button" class="btn small" data-action="cancel-routine">Cancel</button>
      </div>

      <div class="template-bar">
        <select id="templateSelect" class="field" aria-label="Choose a starter timetable template">
          <option value="">Choose a starter template…</option>
          ${templateOpts}
        </select>
        <button type="button" class="btn" data-action="apply-template">Load template</button>
      </div>

      <div class="stack-sm">${rowsHtml}</div>

      <div class="actions" style="margin-top:14px">
        <button type="button" class="btn" data-action="add-draft-row">${icon("Plus", 15)} Add activity</button>
        <button type="button" class="btn primary" data-action="save-routine">${icon("Check", 15)} Save timetable</button>
        <button type="button" class="btn ghost" data-action="cancel-routine">Cancel</button>
      </div>
    </div>
  `;
}

export function renderHomeView(container, store) {
  const { state, ui } = store;
  const targetYear = state.profile.targetYear || 2027;
  const isViewingToday = ui.selectedDate === ui.today;
  const summary = getDaySummary(state, ui.selectedDate, ui.today);
  const daysLeft = daysLeftInYear(ui.today, targetYear);
  const levelInfo = computeUserLevel(state);
  const arcane = computeArcaneScore(state, ui.selectedDate, ui.today);
  const weekWater = getWeeklyHydration(state, ui.today);
  const weekMood = getWeeklyMoodStrip(state, ui.today);
  const carryover = isViewingToday ? getUnfinishedCarryoverTasks(state, ui.today) : [];
  const upcoming = getUpcomingItems(state, ui.today, 7);
  const displayName = state.profile.name || "Night Witch";
  const quote = quoteForDate(ui.selectedDate);
  const catPose = state.profile.catPose || "perched";
  const now = new Date();
  const intel = computeFullIntelligenceSnapshot(state, ui, now);
  const topSmart = intel.priorityQueue[0];
  const mom = intel.momentum;
  const trendChip =
    mom.trend === "rising"
      ? `↗ +${mom.trendDelta}%`
      : mom.trend === "dip"
        ? `↘ ${mom.trendDelta}%`
        : "→ steady";
  const parsedSel = parseDateKey(ui.selectedDate) || now;
  const weekdayLabel = parsedSel.toLocaleDateString(undefined, { weekday: "long" });
  const monthOnly = parsedSel.toLocaleDateString(undefined, { month: "long" });
  const yearNum = parsedSel.getFullYear();

  // Donut SVG geometry (radius 46, circumference ~ 289.03)
  const donutC = 2 * Math.PI * 46;
  const donutOffset = donutC * (1 - arcane.score / 100);

  // Weather chip text on Polaroid card
  const weatherLabel =
    ui.weather.status === "loading"
      ? "Detecting weather…"
      : ui.weather.status === "ready" && ui.weather.data
      ? `${ui.weather.data.tempC}°C · ${ui.weather.data.description}${ui.weather.data.city ? ` · ${ui.weather.data.city}` : ""}`
      : ui.weather.status === "error"
      ? "Tap to retry weather"
      : "Get local weather";

  // Row 0 banner content
  let topStripHtml = "";
  if (!isViewingToday) {
    topStripHtml = `
      <div class="carryover-bar span-12">
        <div class="carryover-left">
          ${icon("Calendar", 18)}
          <span>Viewing <strong>${esc(formatReadableDate(ui.selectedDate))}</strong></span>
        </div>
        <button type="button" class="btn small pill-btn primary" data-action="jump-today">Back to today</button>
      </div>`;
  } else if (carryover.length > 0) {
    topStripHtml = `
      <div class="carryover-bar span-12">
        <div class="carryover-left">
          ${icon("CheckBox", 18)}
          <span class="tabular">${carryover.length} unfinished task${
            carryover.length === 1 ? "" : "s"
          } from earlier days</span>
        </div>
        <button type="button" class="btn small pill-btn" data-action="bring-carryover">Bring them to today</button>
      </div>`;
  } else {
    topStripHtml = `
      <div class="carryover-bar span-12">
        <div class="carryover-left">
          ${icon("Moon", 18)}
          <span class="tabular">${daysLeft} days left in ${targetYear} · All caught up</span>
        </div>
        <button type="button" class="btn small pill-btn" data-go="Calendar">Open calendar</button>
      </div>`;
  }

  // Combined checklist items (Routine first with time, then Quick Tasks with inline edit)
  const checklistHtml = [
    ...summary.routineTasks.map(
      (t, idx) => `
      <div class="d1-task-row ${t.done ? "done" : ""}">
        <button type="button" class="circle-check tabular ${t.done ? "done" : ""}" data-toggle-routine="${esc(
          t.id
        )}" aria-label="${t.done ? "Mark incomplete" : "Mark complete"}: ${esc(t.task)}">
          ${t.done ? icon("Check", 14) : idx + 1}
        </button>
        <span class="d1-task-label">${esc(t.task)}</span>
        ${t.time ? `<span class="d1-task-time tabular">${esc(t.time)}</span>` : ""}
      </div>`
    ),
    ...summary.quickTasks.map((qt, idx) => {
      const num = summary.routineTasks.length + idx + 1;
      if (ui.editingQuickTaskId === qt.id) {
        return `
          <form class="d1-task-row" data-edit-quick-form="${esc(qt.id)}">
            <input class="field" name="text" value="${esc(qt.text)}" maxlength="200" required style="flex:1">
            <button type="submit" class="btn small primary">Save</button>
            <button type="button" class="btn small" data-cancel-edit-quick>Cancel</button>
          </form>`;
      }
      return `
        <div class="d1-task-row ${qt.done ? "done" : ""}">
          <button type="button" class="circle-check tabular ${qt.done ? "done" : ""}" data-toggle-quick="${esc(
            qt.id
          )}" aria-label="${qt.done ? "Mark incomplete" : "Mark complete"}: ${esc(qt.text)}">
            ${qt.done ? icon("Check", 14) : num}
          </button>
          <span class="d1-task-label">${esc(qt.text)}</span>
          <div class="actions nowrap">
            <button type="button" class="btn small ghost" data-edit-quick="${esc(qt.id)}" aria-label="Edit task">${icon(
              "Edit",
              14
            )}</button>
            <button type="button" class="btn small ghost" data-del-quick="${esc(
              qt.id
            )}" aria-label="Delete task">${icon("Close", 14)}</button>
          </div>
        </div>`;
    }),
  ].join("");

  // Habits 2-column ring tiles
  const habitTilesHtml = state.habits
    .slice(0, 6)
    .map((h) => {
      const st = computeHabitStats(h, ui.today);
      const isDoneSelected = h.completedDates.includes(ui.selectedDate);
      const ringC = 2 * Math.PI * 17;
      const ringPct = isDoneSelected ? 1 : Math.min(0.85, (st.currentStreak % 7) / 7);
      const ringOff = ringC * (1 - ringPct);
      return `
        <button type="button" class="habit-tile ${isDoneSelected ? "done" : ""}" data-toggle-habit="${esc(h.id)}">
          <span class="habit-ring-wrap" aria-hidden="true">
            <svg width="42" height="42" viewBox="0 0 42 42">
              <circle cx="21" cy="21" r="17" fill="none" stroke="#2d204a" stroke-width="3.2"/>
              <circle cx="21" cy="21" r="17" fill="none" stroke="${
                isDoneSelected ? "#5eead4" : "#a855f7"
              }" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="${ringC.toFixed(
                1
              )}" stroke-dashoffset="${ringOff.toFixed(1)}" transform="rotate(-90 21 21)"/>
            </svg>
            <span class="habit-ring-icon">${icon(isDoneSelected ? "Check" : "Sparkle", 14)}</span>
          </span>
          <span class="habit-tile-text">
            <span class="habit-tile-name">${esc(h.name)}</span>
            <span class="habit-tile-streak tabular">${icon("Flame", 12)} ${st.currentStreak} day${
              st.currentStreak === 1 ? "" : "s"
            }</span>
          </span>
        </button>`;
    })
    .join("");

  // Water glasses row
  const waterGoal = arcane.waterGoal;
  const waterCupsHtml = Array.from({ length: waterGoal }, (_, i) => {
    const num = i + 1;
    const filled = num <= summary.water;
    return `
      <button type="button" class="water-cup-btn ${filled ? "filled" : ""}" data-set-water="${num}" aria-label="Set water to ${num} of ${waterGoal} glasses" aria-pressed="${
        filled ? "true" : "false"
      }">
        ${renderWaterCup(filled)}
      </button>`;
  }).join("");

  container.innerHTML = `
    <div class="bento-grid">
      ${topStripHtml}

      <!-- Row 1: Hero Greeting Banner with Witch's Black Cat Familiar -->
      <article class="card hero-card span-12">
        <div class="hero-grid">
          <div class="hero-content">
            <div>
              <div class="hero-date-eyebrow">${esc(formatReadableDate(ui.selectedDate))}</div>
              <h1 class="hero-greeting">${timeOfDayGreeting(now)}, <em>${esc(displayName)}.</em></h1>
              <p class="hero-subline">Small steps, dark magic, steady discipline.</p>
            </div>

            <div class="affirmation-box">
              <div class="affirmation-eyebrow">
                <span>${icon("Sparkle", 12)} ${summary.focus ? "TODAY'S #1 FOCUS" : "TODAY'S AFFIRMATION"}</span>
                <button type="button" class="link-btn xs" id="toggleFocusEditBtn">
                  ${summary.focus ? "Edit focus" : "+ Set focus"}
                </button>
              </div>
              <p class="affirmation-text" id="affirmationDisplay">“${esc(summary.focus || quote)}”</p>
              <form id="inlineFocusForm" class="actions hidden" style="margin-top:10px">
                <input id="inlineFocusInput" class="field" placeholder="Your #1 priority today…" value="${esc(
                  summary.focus
                )}" maxlength="200" style="flex:1">
                <button type="submit" class="btn small primary">Save</button>
                <button type="button" class="btn small" id="cancelFocusEditBtn">Cancel</button>
              </form>
            </div>

            <div class="hero-xp-row">
              ${renderCatAvatar(36)}
              <div class="hero-xp-meta">
                <div class="row">
                  <span class="hero-xp-title">Level ${levelInfo.level} · ${esc(levelInfo.rank)}</span>
                  <span class="xs muted tabular">${levelInfo.percent}%</span>
                </div>
                <div class="progress-track" style="margin:5px 0 4px">
                  <div class="progress-fill" style="width:${levelInfo.percent}%"></div>
                </div>
                <div class="hero-xp-sub tabular">${levelInfo.xp.toLocaleString()} XP · ${levelInfo.xpToNext} XP to level ${
                  levelInfo.level + 1
                }</div>
              </div>
            </div>
          </div>

          <div class="hero-art-col">
            <div class="hero-pose-controls" role="group" aria-label="Black cat familiar pose">
              <button type="button" class="pose-chip ${catPose === "perched" ? "active" : ""}" data-cat-pose="perched">Perched</button>
              <button type="button" class="pose-chip ${catPose === "stargazing" ? "active" : ""}" data-cat-pose="stargazing">Moon</button>
              <button type="button" class="pose-chip ${catPose === "curled" ? "active" : ""}" data-cat-pose="curled">Rest</button>
            </div>
            ${renderBlackCatHeroScene(catPose)}
          </div>
        </div>
      </article>

      <!-- Row 1.5: Luka Smart Intelligence & 1-Tap Mobile Command Strip -->
      <article class="card smart-command-card span-12" id="smartCommandCard">
        <div class="smart-cmd-top">
          <div class="smart-cmd-left">
            <span class="momentum-grade-badge grade-${esc(mom.grade.toLowerCase())}" title="14-day exponential momentum grade">${esc(
              mom.grade
            )}</span>
            <div style="min-width:0">
              <div class="smart-cmd-eyebrow">
                <span>${icon("Sparkle", 12)} LUKA INTELLIGENCE · ${esc(topSmart.tag)}</span>
                <span class="xs tabular ${
                  mom.trend === "rising" ? "text-ok" : mom.trend === "dip" ? "text-warn" : "muted"
                }">${mom.momentumScore}/100 (${esc(trendChip)})</span>
              </div>
              <div class="smart-cmd-title">${esc(topSmart.title)}</div>
              <div class="xs muted">${esc(
                intel.burnout.level !== "low" ? intel.burnout.recommendation : topSmart.reason
              )}</div>
            </div>
          </div>
          <button type="button" class="btn small primary smart-cmd-cta" data-smart-act="${esc(
            topSmart.actionType
          )}" data-smart-target="${esc(topSmart.target || "Home")}" data-smart-id="${esc(
            topSmart.targetId || ""
          )}">
            ${esc(topSmart.actionLabel)} →
          </button>
        </div>

        <div class="mobile-snap-strip" role="group" aria-label="One-tap quick actions">
          <button type="button" class="quick-chip snap-chip" data-quick-water>💧 +1 Water (${summary.water}/${waterGoal})</button>
          <button type="button" class="quick-chip snap-chip" data-nav="Mood">💜 Log Mood</button>
          <button type="button" class="quick-chip snap-chip" data-nav="Reminders">🔔 Reminders</button>
          <button type="button" class="quick-chip snap-chip" data-nav="Progress">✦ Insights</button>
          <button type="button" class="quick-chip snap-chip" data-nav="Money">💸 Money</button>
          ${
            intel.burnout.level !== "low"
              ? `<span class="badge badge-warn snap-chip">Energy Shield: ${esc(intel.burnout.level)}</span>`
              : ""
          }
        </div>
      </article>

      <!-- Highlighted Timetable Builder Spotlight Card (Impossible to Miss!) -->
      <article class="card timetable-spotlight span-12" id="timetableSpotlight">
        <div class="row wrap">
          <div class="card-head-left">
            <span class="card-icon-badge spotlight-icon">${icon("Clock", 19)}</span>
            <div>
              <div class="spotlight-kicker">${icon("Sparkle", 12)} DAILY RITUAL SCHEDULE</div>
              <h2 class="card-title">${
                state.routine.length
                  ? `My Daily Timetable (${state.routine.length} block${state.routine.length === 1 ? "" : "s"})`
                  : "Build Your Personal Daily Timetable"
              }</h2>
              <p class="card-sub">${
                state.routine.length
                  ? "Tap Edit Timetable to reorder blocks or pick times with the Arcane Clock."
                  : "Start with a 1-tap preset below or craft your custom schedule with the Arcane Time Picker."
              }</p>
            </div>
          </div>
          <div class="actions">
            <button type="button" class="btn primary" data-action="edit-routine">
              ${icon("Clock", 16)} ${
                ui.editingRoutine
                  ? "Close Editor"
                  : state.routine.length
                  ? "Edit Timetable"
                  : "Build My Timetable"
              }
            </button>
          </div>
        </div>

        ${
          !ui.editingRoutine && state.routine.length === 0
            ? `<div class="quick-chips-row" style="margin-top:12px" aria-label="One-tap timetable templates">
                <span class="xs muted" style="align-self:center;margin-inline-end:4px">1-tap starter:</span>
                <button type="button" class="quick-chip" data-instant-template="al_original">✦ A/L Focus (Original)</button>
                <button type="button" class="quick-chip" data-instant-template="student">Student Day</button>
                <button type="button" class="quick-chip" data-instant-template="university">University</button>
                <button type="button" class="quick-chip" data-instant-template="office">Office 9-to-5</button>
                <button type="button" class="quick-chip" data-instant-template="fitness">Health &amp; Fitness</button>
              </div>`
            : !ui.editingRoutine
            ? (() => {
                const doneRoutine = summary.routineTasks.filter((r) => r.done).length;
                const totalRoutine = summary.routineTasks.length;
                const routinePct = totalRoutine ? Math.round((doneRoutine / totalRoutine) * 100) : 0;
                const expanded = Boolean(ui.timetableExpanded);
                const visibleRows = expanded ? summary.routineTasks : summary.routineTasks.slice(0, 5);
                return `
                  <div class="timeline-meta-bar">
                    <span class="xs text-secondary tabular">${doneRoutine} of ${totalRoutine} completed (${routinePct}%) · Tap any block to check off</span>
                    <div class="progress-track" style="margin-top:6px"><div class="progress-fill" style="width:${routinePct}%"></div></div>
                  </div>
                  <div class="ritual-timeline" role="list" aria-label="Daily timetable">
                    ${visibleRows
                      .map(
                        (r) => `
                        <button type="button" class="timeline-item ${r.done ? "done" : ""}" data-toggle-routine="${esc(
                          r.id
                        )}" role="listitem" aria-pressed="${r.done ? "true" : "false"}">
                          <span class="timeline-node ${r.done ? "done" : ""}" aria-hidden="true">
                            ${r.done ? icon("Check", 13) : ""}
                          </span>
                          <span class="timeline-body">
                            <span class="timeline-time tabular">${esc(r.time || "Anytime")}</span>
                            <span class="timeline-task">${esc(r.task)}</span>
                          </span>
                          <span class="timeline-status xs ${r.done ? "text-ok" : "muted"}">${r.done ? "Done" : "Tap"}</span>
                        </button>`
                      )
                      .join("")}
                  </div>
                  ${
                    totalRoutine > 5
                      ? `<div style="margin-top:10px;text-align:center">
                          <button type="button" class="btn small ghost" data-action="toggle-tt-expand">
                            ${expanded ? "Show fewer rituals ↑" : `Show all ${totalRoutine} rituals ↓`}
                          </button>
                        </div>`
                      : ""
                  }`;
              })()
            : ""
        }
      </article>

      ${ui.editingRoutine ? renderTimetableEditor(ui) : ""}

      <!-- Row 2 Left: Photo / Altar of the Day Polaroid Card -->
      <article class="card polaroid-card span-6">
        <div class="polaroid-tape" aria-hidden="true"></div>
        <div class="polaroid-frame">
          ${
            summary.photo
              ? `<img class="polaroid-img" src="${esc(summary.photo)}" alt="Photo of the day for ${esc(
                  ui.selectedDate
                )}">`
              : renderDefaultAltarArt()
          }
          <button type="button" class="polaroid-weather-pill" data-action="load-weather" title="Fetch or refresh local weather">
            ${icon("Cloud", 14)}
            <span>${esc(weatherLabel)}</span>
          </button>
          <div class="polaroid-overlay-actions">
            <button type="button" class="btn small pill-btn polaroid-change-btn" id="changePhotoBtn">
              ${icon("Camera", 14)} ${summary.photo ? "Change photo" : "Add photo"}
            </button>
            <input id="dayPhotoInput" type="file" accept="image/*" class="sr-only" aria-label="Choose photo of the day">
          </div>
        </div>
        <div class="polaroid-caption-row">
          <div>
            <span class="polaroid-script">${summary.photo ? "Photo of the day" : "Altar of the night"}</span>
            <span class="small muted" style="margin-inline-start:8px">${esc(formatShortDate(ui.selectedDate))}</span>
          </div>
          ${
            summary.photo
              ? `<button type="button" class="btn small ghost" data-action="clear-photo" aria-label="Remove photo">${icon(
                  "Close",
                  15
                )}</button>`
              : ""
          }
        </div>
      </article>

      <!-- Row 2 Right: Top Priorities & Daily Checklist Card -->
      <article class="card checklist-card span-6" id="dailyChecklistCard">
        <div class="card-head">
          <div class="card-head-left">
            <span class="card-icon-badge">${icon("Check", 17)}</span>
            <div>
              <h2 class="card-title">Daily Checklist</h2>
              <p class="card-sub">What matters most today</p>
            </div>
          </div>
          <div class="actions">
            <span class="pill tabular">${summary.completed}/${summary.total}</span>
            <button type="button" class="btn small" data-action="edit-routine">Timetable</button>
          </div>
        </div>

        <div class="check-list">
          ${
            checklistHtml ||
            `<div class="inner-tile muted small">No activities yet. Add a quick task below or tap <b>Timetable</b> to load a daily schedule.</div>`
          }
        </div>

        <form id="quickTaskForm" class="actions" style="margin-top:12px">
          <input id="quickTaskInput" class="field" style="flex:1" placeholder="Add a quick task…" maxlength="200">
          <button type="submit" class="btn primary small">${icon("Plus", 15)} Add</button>
          ${
            summary.completed > 0
              ? `<button type="button" class="btn small ghost" data-action="reset-day" title="Uncheck all">Reset</button>`
              : ""
          }
        </form>
      </article>

      <!-- Row 3 Left: Habits Today -->
      <article class="card span-6">
        <div class="card-head">
          <div class="card-head-left">
            <span class="card-icon-badge">${icon("Habits", 18)}</span>
            <div>
              <h2 class="card-title">Habits today</h2>
              <p class="card-sub tabular">${arcane.habitsDone} of ${arcane.habitsTotal} done</p>
            </div>
          </div>
          <button type="button" class="link-btn" data-go="Habits">Habits ${icon("ChevronRight", 14)}</button>
        </div>

        ${
          state.habits.length
            ? `<div class="habits-bento-grid">${habitTilesHtml}</div>`
            : `<div class="inner-tile">
                <p class="small muted" style="margin-bottom:10px">No daily habits yet. Create your first ritual to build streaks.</p>
                <button type="button" class="btn small primary" data-go="Habits">${icon("Plus", 14)} Add habits</button>
              </div>`
        }
      </article>

      <!-- Row 3 Right: Arcane Score Donut Gauge -->
      <article class="card span-6">
        <div class="card-head">
          <div class="card-head-left">
            <span class="card-icon-badge">${icon("Sparkle", 18)}</span>
            <div>
              <h2 class="card-title">Arcane score</h2>
              <p class="card-sub">Checklist, habits, water and mood</p>
            </div>
          </div>
        </div>

        <div class="score-layout">
          <div class="donut-wrap" role="img" aria-label="Arcane daily score ${arcane.score} out of 100">
            <svg width="118" height="118" viewBox="0 0 118 118">
              <defs>
                <linearGradient id="scoreArcGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#c084fc"/>
                  <stop offset="55%" stop-color="#9333ea"/>
                  <stop offset="100%" stop-color="#e879f9"/>
                </linearGradient>
              </defs>
              <circle cx="59" cy="59" r="46" fill="none" stroke="#22193b" stroke-width="11"/>
              <circle cx="59" cy="59" r="46" fill="none" stroke="url(#scoreArcGrad)" stroke-width="11"
                stroke-linecap="round"
                stroke-dasharray="${donutC.toFixed(1)}"
                stroke-dashoffset="${donutOffset.toFixed(1)}"
                transform="rotate(-90 59 59)"/>
            </svg>
            <div class="donut-center">
              <div class="donut-num tabular">${arcane.score}</div>
              <div class="donut-denom">/100</div>
            </div>
          </div>

          <div class="score-bars">
            <div class="score-bar-row">
              <span>Checklist</span>
              <div class="progress-track"><div class="progress-fill" style="width:${arcane.tasksPct}%"></div></div>
            </div>
            <div class="score-bar-row">
              <span>Habits</span>
              <div class="progress-track"><div class="progress-fill success" style="width:${arcane.habitsPct}%"></div></div>
            </div>
            <div class="score-bar-row">
              <span>Water</span>
              <div class="progress-track"><div class="progress-fill water" style="width:${arcane.waterPct}%"></div></div>
            </div>
            <div class="score-bar-row">
              <span>Mood</span>
              <div class="progress-track"><div class="progress-fill warn" style="width:${arcane.moodPct}%"></div></div>
            </div>
          </div>
        </div>

        <div style="text-align:center">
          <span class="streak-banner-pill tabular">
            ${icon("Flame", 14)} ${arcane.bestStreak} day${arcane.bestStreak === 1 ? "" : "s"} · Best streak
          </span>
        </div>
      </article>

      <!-- Row 4 Left: Water Hydration Tracker -->
      <article class="card span-6">
        <div class="card-head">
          <div class="card-head-left">
            <span class="card-icon-badge" style="color:var(--status-water)">${icon("Water", 18)}</span>
            <div>
              <h2 class="card-title">Water</h2>
              <p class="card-sub tabular">${summary.water} of ${waterGoal} glasses</p>
            </div>
          </div>
        </div>

        <div class="water-cups-row">${waterCupsHtml}</div>

        <div class="week-strip-label">This week</div>
        <div class="water-week-grid">
          ${weekWater
            .map(
              (d) => `
              <div class="water-week-col" title="${d.dateKey}: ${d.water} glasses">
                <div class="water-capsule-track">
                  <div class="water-capsule-fill" style="height:${d.percent}%"></div>
                </div>
                <span class="xs muted">${esc(d.letter)}</span>
              </div>`
            )
            .join("")}
        </div>
      </article>

      <!-- Row 4 Right: Mood Faces + Weekly Mood Strip -->
      <article class="card span-6">
        <div class="card-head">
          <div class="card-head-left">
            <span class="card-icon-badge" style="color:var(--orchid-400)">${icon("Mood", 18)}</span>
            <div>
              <h2 class="card-title">Mood</h2>
              <p class="card-sub">How do you feel?</p>
            </div>
          </div>
          <button type="button" class="link-btn" data-go="Mood">History ${icon("ChevronRight", 14)}</button>
        </div>

        <div class="mood-faces-row">
          ${D1_MOOD_FACES.map(
            (f) => `
            <button type="button" class="mood-face-btn ${summary.mood === f.id ? "selected" : ""}" data-home-mood="${esc(
              f.id
            )}" aria-pressed="${summary.mood === f.id ? "true" : "false"}">
              ${renderMoodFaceSvg(f, 34)}
              <span>${esc(f.short)}</span>
            </button>`
          ).join("")}
        </div>

        <div class="week-strip-label">This week</div>
        <div class="mood-week-grid">
          ${weekMood
            .map((d) => {
              const matched = D1_MOOD_FACES.find((f) => f.id === d.mood);
              return `
                <div class="mood-week-col" title="${esc(d.dateKey)}${d.mood ? ": " + esc(d.mood) : ""}">
                  <div class="mood-week-dot">
                    ${matched ? renderMoodFaceSvg(matched, 22) : ""}
                  </div>
                  <span class="xs muted">${esc(d.letter)}</span>
                </div>`;
            })
            .join("")}
        </div>
      </article>

      <!-- Row 5 Left: Live Arcane Analog Clock & Date Card -->
      <article class="card span-6">
        <div class="clock-card-body">
          <div>
            <div class="clock-big-month">${esc(monthOnly)} <span class="tabular">${yearNum}</span></div>
            <div class="small muted">${esc(weekdayLabel)}</div>
            <div class="clock-big-time tabular" id="clockHeroDigital">${now.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}</div>
            <div class="actions" style="margin-top:10px">
              <button type="button" class="btn small" data-go="Journal">${icon("Journal", 14)} Journal</button>
              <button type="button" class="btn small" data-go="Money">${icon("Money", 14)} Money</button>
            </div>
          </div>
          ${renderAnalogClockSvg(now)}
        </div>
      </article>

      <!-- Row 5 Right: Coming Up (Next 7 Days) -->
      <article class="card span-6">
        <div class="card-head">
          <div class="card-head-left">
            <span class="card-icon-badge">${icon("Calendar", 17)}</span>
            <div>
              <h2 class="card-title">Coming up</h2>
              <p class="card-sub">Next 7 days</p>
            </div>
          </div>
          <button type="button" class="icon-btn" data-go="Reminders" aria-label="Add reminder">${icon("Plus", 17)}</button>
        </div>

        <div class="stack-sm">
          ${
            upcoming
              .slice(0, 4)
              .map(
                (item) => `
                <div class="upcoming-item">
                  <div style="min-width:0">
                    <div class="small" style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(
                      item.title
                    )}</div>
                    <div class="xs muted tabular">${esc(formatShortDate(item.dateKey))} · ${
                  item.kind === "goal" ? "Goal deadline" : "Reminder"
                }</div>
                  </div>
                  <span class="badge tabular">${esc(item.timeLabel)}</span>
                </div>`
              )
              .join("") ||
            `<div class="inner-tile small muted">No reminders or goal deadlines in the next 7 days. Tap <b>+</b> to schedule one.</div>`
          }
        </div>
      </article>
    </div>
  `;

  // Wire all interactive events cleanly
  container.querySelector("[data-action='jump-today']")?.addEventListener("click", () => store.jumpToToday());
  container
    .querySelector("[data-action='bring-carryover']")
    ?.addEventListener("click", () => store.bringCarryoverTasksToToday());
  container.querySelector("[data-action='load-weather']")?.addEventListener("click", () => {
    store.loadWeather(ui.weather.status === "ready");
  });

  // Hero cat pose switcher
  container.querySelectorAll("[data-cat-pose]").forEach((btn) => {
    btn.addEventListener("click", () => store.setCatPose(btn.dataset.catPose));
  });

  // Inline focus editor inside hero affirmation box
  const focusForm = container.querySelector("#inlineFocusForm");
  const focusDisplay = container.querySelector("#affirmationDisplay");
  container.querySelector("#toggleFocusEditBtn")?.addEventListener("click", () => {
    focusForm?.classList.toggle("hidden");
    focusDisplay?.classList.toggle("hidden");
    container.querySelector("#inlineFocusInput")?.focus();
  });
  container.querySelector("#cancelFocusEditBtn")?.addEventListener("click", () => {
    focusForm?.classList.add("hidden");
    focusDisplay?.classList.remove("hidden");
  });
  focusForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    store.setDailyFocus(container.querySelector("#inlineFocusInput")?.value || "");
  });

  // Photo of the day: hydrate from browser IndexedDB/localStorage cache if missing + reliable mobile upload
  const activeDateKey = ui.selectedDate;
  if (!summary.photo) {
    loadPhotoFromCache(activeDateKey).then((cachedUrl) => {
      if (cachedUrl && store.ui.selectedDate === activeDateKey && !store.state.days[activeDateKey]?.photo) {
        store.setDayPhoto(cachedUrl, activeDateKey, { silentToast: true });
      }
    });
  }

  const changePhotoBtn = container.querySelector("#changePhotoBtn");
  const dayPhotoInput = container.querySelector("#dayPhotoInput");
  changePhotoBtn?.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    dayPhotoInput?.click();
  });

  dayPhotoInput?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (changePhotoBtn) {
      changePhotoBtn.disabled = true;
      changePhotoBtn.textContent = "Saving…";
    }
    try {
      const dataUrl = await compressImageFile(file);
      if (!store.setDayPhoto(dataUrl, activeDateKey)) {
        store.notifyToast("Photo could not be saved — try a smaller JPG/PNG image.", { tone: "error" });
      }
    } catch (err) {
      store.notifyToast(err?.message || "Could not process image.", { tone: "error" });
    } finally {
      e.target.value = "";
      if (changePhotoBtn) changePhotoBtn.disabled = false;
    }
  });
  container.querySelector("[data-action='clear-photo']")?.addEventListener("click", () => {
    store.setDayPhoto("", activeDateKey);
  });

  // Smart Command 1-tap action & quick water chip
  container.querySelector("[data-smart-act]")?.addEventListener("click", (e) => {
    const btn = e.currentTarget;
    const act = btn.dataset.smartAct;
    const target = btn.dataset.smartTarget || "Home";
    const id = btn.dataset.smartId || "";
    if (act === "toggle-routine" && id) {
      store.toggleRoutineTask(id, ui.today);
    } else if (act === "toggle-habit" && id) {
      store.toggleHabit(id, ui.today);
    } else if (act === "add-water") {
      const cur = getDaySummary(store.state, ui.today, ui.today).water;
      store.setWaterCount(cur + 1, ui.today);
      store.notifyToast("Hydration +1 glass! Luka approves 💧");
    } else if (act === "bring-carryover") {
      store.bringCarryoverTasksToToday();
    } else if (act === "open-timetable") {
      store.openTimetableBuilder();
    } else {
      store.navigate(target);
    }
  });

  container.querySelector("[data-quick-water]")?.addEventListener("click", () => {
    const cur = getDaySummary(store.state, ui.selectedDate, ui.today).water;
    store.setWaterCount(cur + 1, ui.selectedDate);
  });

  // Timetable editor controls & 1-tap instant templates
  container.querySelector("[data-action='toggle-tt-expand']")?.addEventListener("click", () => {
    ui.timetableExpanded = !ui.timetableExpanded;
    store.emit();
  });
  container.querySelectorAll("[data-instant-template]").forEach((btn) => {
    btn.addEventListener("click", () => {
      store.startEditingRoutine();
      store.applyRoutineTemplate(btn.dataset.instantTemplate);
      store.saveRoutineDraft();
    });
  });
  container.querySelectorAll("[data-action='edit-routine']").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (ui.editingRoutine) store.cancelEditingRoutine();
      else store.startEditingRoutine();
    });
  });
  container.querySelectorAll("[data-action='cancel-routine']").forEach((b) => {
    b.addEventListener("click", () => store.cancelEditingRoutine());
  });
  container.querySelector("[data-action='add-draft-row']")?.addEventListener("click", () => {
    store.addRoutineDraftRow();
    const rows = container.querySelectorAll("[data-draft-idx]");
    rows[rows.length - 1]?.querySelector("[data-draft-field='task']")?.focus();
  });
  container.querySelector("[data-action='save-routine']")?.addEventListener("click", () => store.saveRoutineDraft());
  container.querySelector("[data-action='apply-template']")?.addEventListener("click", () => {
    const key = container.querySelector("#templateSelect")?.value;
    if (!key) {
      store.notifyToast("Choose a starter template first.");
      return;
    }
    store.applyRoutineTemplate(key);
  });
  container.querySelectorAll("[data-draft-idx]").forEach((row) => {
    const idx = Number(row.dataset.draftIdx);
    row.querySelector("[data-draft-pick-time]")?.addEventListener("click", () => {
      const currentVal = ui.routineDraft[idx]?.time || "";
      store.openTimePicker?.({
        mode: "timetable",
        title: ui.routineDraft[idx]?.task ? `Time for ${ui.routineDraft[idx].task}` : "Pick activity time",
        initialValue: currentVal,
        onConfirm: (formatted) => {
          store.updateRoutineDraftRow(idx, "time", formatted);
          store.emit();
        },
      });
    });
    row.querySelectorAll("[data-draft-field]").forEach((inp) => {
      inp.addEventListener("input", () => store.updateRoutineDraftRow(idx, inp.dataset.draftField, inp.value));
    });
    row.querySelector("[data-draft-del]")?.addEventListener("click", () => store.removeRoutineDraftRow(idx));
    row.querySelectorAll("[data-draft-move]").forEach((btn) => {
      btn.addEventListener("click", () => store.moveRoutineDraftRow(idx, Number(btn.dataset.draftMove)));
    });
  });

  // Checklist & Quick tasks
  container.querySelector("#quickTaskForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const inp = container.querySelector("#quickTaskInput");
    if (inp && store.addQuickTask(inp.value)) inp.value = "";
  });
  container.querySelector("[data-action='reset-day']")?.addEventListener("click", () => {
    store.requestConfirm({
      title: "Reset checklist?",
      message: `Uncheck all completed tasks for ${ui.selectedDate}? You can still undo immediately after.`,
      confirmLabel: "Reset checks",
      danger: true,
      onConfirm: () => store.resetDayProgress(),
    });
  });
  container.querySelectorAll("[data-toggle-routine]").forEach((btn) => {
    btn.addEventListener("click", () => store.toggleRoutineTask(btn.dataset.toggleRoutine));
  });
  container.querySelectorAll("[data-toggle-quick]").forEach((btn) => {
    btn.addEventListener("click", () => store.toggleQuickTask(btn.dataset.toggleQuick));
  });
  container.querySelectorAll("[data-edit-quick]").forEach((btn) => {
    btn.addEventListener("click", () => store.setEditingQuickTask(btn.dataset.editQuick));
  });
  container.querySelectorAll("[data-cancel-edit-quick]").forEach((btn) => {
    btn.addEventListener("click", () => store.setEditingQuickTask(null));
  });
  container.querySelectorAll("[data-edit-quick-form]").forEach((form) => {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      store.editQuickTask(form.dataset.editQuickForm, form.querySelector("[name='text']")?.value || "");
    });
  });
  container.querySelectorAll("[data-del-quick]").forEach((btn) => {
    btn.addEventListener("click", () => store.deleteQuickTask(btn.dataset.delQuick));
  });

  // Habits, Water, Mood, Navigation shortcuts
  container.querySelectorAll("[data-toggle-habit]").forEach((btn) => {
    btn.addEventListener("click", () => store.toggleHabit(btn.dataset.toggleHabit, ui.selectedDate));
  });
  container.querySelectorAll("[data-set-water]").forEach((btn) => {
    btn.addEventListener("click", () => store.setWaterCount(Number(btn.dataset.setWater), ui.selectedDate));
  });
  container.querySelectorAll("[data-home-mood]").forEach((btn) => {
    btn.addEventListener("click", () => store.setMood(btn.dataset.homeMood, ui.selectedDate));
  });
  container.querySelectorAll("[data-go]").forEach((btn) => {
    btn.addEventListener("click", () => store.navigate(btn.dataset.go));
  });
}
