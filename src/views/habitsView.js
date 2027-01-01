/**
 * Habits View — Unified Dark Evil-Purple Witch's Black Cat Design System
 */

import { computeHabitStats, HABIT_MILESTONES } from "../domain/algorithms.js";
import { formatShortWeekday } from "../utils/date.js";
import { esc } from "../utils/format.js";
import { icon } from "./icons.js";

export function renderHabitsView(container, store) {
  const { state, ui } = store;

  const cards = state.habits
    .map((h) => {
      const s = computeHabitStats(h, ui.today);
      const badges = s.unlockedMilestones
        .map((m) => `<span class="badge badge-ok" title="${esc(m.label)}">${m.icon} ${m.days}d</span>`)
        .join("");

      const nextNote = s.nextMilestone
        ? `Next milestone: ${s.nextMilestone.icon} ${s.nextMilestone.label} (${
            s.nextMilestone.days - s.currentStreak
          }d to go)`
        : "All milestone crowns unlocked";

      const dots = s.last7Days
        .map(
          (d) => `
          <button type="button" class="habit-dot ${d.done ? "done" : ""}" data-habit-id="${esc(
            h.id
          )}" data-habit-date="${d.dateKey}" title="${d.dateKey} (${d.done ? "Completed" : "Not done"})">
            <span>${esc(formatShortWeekday(d.dateKey).slice(0, 2))}</span>
          </button>`
        )
        .join("");

      return `
        <div class="inner-tile">
          <div class="row wrap">
            <div style="flex:1;min-width:180px">
              <strong>${esc(h.name)}</strong>
              <div class="xs muted tabular" style="margin-top:3px">
                Streak: <b class="text-warn">${s.currentStreak}d</b> · Best: <b>${s.bestStreak}d</b> · Total: <b>${
                  s.totalCompletions
                }</b>
              </div>
            </div>
            <div class="actions">
              ${badges}
              <button type="button" class="btn small ${s.doneToday ? "primary" : ""}" data-habit-toggle="${esc(h.id)}">
                ${s.doneToday ? `${icon("Check", 14)} Done today` : "Mark done"}
              </button>
              <button type="button" class="btn small danger" data-habit-del="${esc(h.id)}" aria-label="Delete habit">${icon(
                "Trash",
                14
              )}</button>
            </div>
          </div>

          <div class="row wrap" style="margin-top:12px">
            <div class="habit-dots">${dots}</div>
            <span class="xs muted">${esc(nextNote)}</span>
          </div>
        </div>`;
    })
    .join("");

  container.innerHTML = `
    <div class="stack">
      <div class="page-header">
        <div>
          <h1 class="page-title">Habits</h1>
          <p class="small muted" style="margin:0">Tap any day in the last 7 days to check in or undo. Streaks reset automatically if a day is missed.</p>
        </div>
        <span class="pill small">Milestones: ${HABIT_MILESTONES.map((m) => `${m.days}d ${m.icon}`).join(" · ")}</span>
      </div>

      <article class="card">
        <form id="addHabitForm" class="actions" style="margin-bottom:8px">
          <input id="habitNameInput" class="field" style="flex:1" placeholder="New daily ritual (e.g. Read 20 min, Meditation)…" maxlength="140" required>
          <button type="submit" class="btn primary">${icon("Plus", 15)} Add habit</button>
        </form>
        <div class="quick-chips-row" style="margin-bottom:14px" aria-label="Quick starter habits">
          ${["Meditation 15 min", "Workout 30 min", "Read 10 pages", "Study 2 hours", "No phone first hour"]
            .map((label) => `<button type="button" class="quick-chip" data-quick-habit="${esc(label)}">+ ${esc(label)}</button>`)
            .join("")}
        </div>

        <div class="stack-sm">
          ${cards || '<div class="inner-tile small muted">No habits yet. Add your first daily ritual above.</div>'}
        </div>
      </article>
    </div>
  `;

  container.querySelectorAll("[data-quick-habit]").forEach((btn) => {
    btn.addEventListener("click", () => store.addHabit(btn.dataset.quickHabit));
  });

  container.querySelector("#addHabitForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const inp = container.querySelector("#habitNameInput");
    if (inp && store.addHabit(inp.value)) inp.value = "";
  });

  container.querySelectorAll("[data-habit-toggle]").forEach((btn) => {
    btn.addEventListener("click", () => store.toggleHabit(btn.dataset.habitToggle, ui.today));
  });

  container.querySelectorAll("[data-habit-id][data-habit-date]").forEach((btn) => {
    btn.addEventListener("click", () => {
      store.toggleHabit(btn.dataset.habitId, btn.dataset.habitDate);
    });
  });

  container.querySelectorAll("[data-habit-del]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.habitDel;
      store.requestConfirm({
        title: "Delete habit?",
        message: "This removes the habit and its streak history. You can still undo immediately after.",
        confirmLabel: "Delete",
        danger: true,
        onConfirm: () => store.deleteHabit(id),
      });
    });
  });
}
