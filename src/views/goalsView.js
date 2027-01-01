/**
 * Goals & Vision View — Unified Dark Evil-Purple Witch's Black Cat Design System
 */

import { sortGoals } from "../domain/algorithms.js";
import { addDays, formatShortDate } from "../utils/date.js";
import { esc } from "../utils/format.js";
import { icon } from "./icons.js";

function renderDeadlineBadge(g) {
  if (!g.deadline) return "";
  if (g.completed) {
    return `<span class="badge badge-ok">Completed · ${esc(formatShortDate(g.deadline))}</span>`;
  }
  if (g.isOverdue) {
    return `<span class="badge badge-danger tabular">Overdue ${Math.abs(g.daysRemaining)}d</span>`;
  }
  if (g.isDueToday) {
    return `<span class="badge badge-warn">Due today</span>`;
  }
  return `<span class="badge tabular">${g.daysRemaining}d left · ${esc(formatShortDate(g.deadline))}</span>`;
}

export function renderGoalsView(container, store) {
  const { state, ui } = store;
  const goals = sortGoals(state.goals, ui.today);
  const completedCount = goals.filter((g) => g.completed).length;

  container.innerHTML = `
    <div class="stack">
      <div class="page-header">
        <div>
          <h1 class="page-title">Goals & Vision</h1>
          <p class="small muted" style="margin:0">Keep your intentions measurable and drag to track milestones.</p>
        </div>
        <span class="pill tabular">${completedCount} / ${goals.length} completed</span>
      </div>

      <article class="card">
        <form id="addGoalForm" class="goal-form">
          <input id="goalTitle" class="field" placeholder="Add a 2027 goal…" maxlength="200" required>
          <input id="goalDeadline" type="hidden" value="">
          <button type="button" class="time-trigger-btn tabular" id="pickGoalDeadlineBtn" aria-label="Choose optional goal deadline">
            ${icon("Calendar", 15)}
            <span id="goalDeadlineLabel">Optional deadline</span>
          </button>
          <button type="submit" class="btn primary">${icon("Plus", 15)} Add goal</button>
        </form>
        <div class="quick-chips-row" aria-label="Quick deadline presets">
          <button type="button" class="quick-chip" data-goal-deadline="${addDays(ui.today, 7)}">+1 week</button>
          <button type="button" class="quick-chip" data-goal-deadline="${addDays(ui.today, 30)}">+1 month</button>
          <button type="button" class="quick-chip" data-goal-deadline="${addDays(ui.today, 90)}">+3 months</button>
          <button type="button" class="quick-chip" data-goal-deadline="${state.profile.targetYear || 2027}-12-31">End of ${
            state.profile.targetYear || 2027
          }</button>
        </div>

        <div class="stack-sm" style="margin-top:16px">
          ${
            goals
              .map((g) => {
                if (ui.editingGoalId === g.id) {
                  return `
                    <form class="inner-tile" data-edit-goal-form="${esc(g.id)}">
                      <div class="goal-form">
                        <input class="field" name="title" value="${esc(g.title)}" maxlength="200" required>
                        <input type="hidden" name="deadline" value="${esc(g.deadline)}">
                        <button type="button" class="time-trigger-btn tabular" data-pick-edit-goal-date>
                          ${icon("Calendar", 14)}
                          <span>${g.deadline ? esc(formatShortDate(g.deadline)) : "No deadline"}</span>
                        </button>
                        <div class="actions">
                          <button type="submit" class="btn small primary">Save</button>
                          <button type="button" class="btn small" data-cancel-edit-goal>Cancel</button>
                        </div>
                      </div>
                    </form>`;
                }

                return `
                  <div class="inner-tile">
                    <div class="row wrap">
                      <label class="row" style="flex:1;justify-content:flex-start;cursor:pointer;min-width:0">
                        <input type="checkbox" data-toggle-goal="${esc(g.id)}" ${g.completed ? "checked" : ""} style="accent-color:var(--accent-500);width:18px;height:18px;flex-shrink:0">
                        <span style="${g.completed ? "text-decoration:line-through;color:var(--text-muted);" : ""}font-weight:600;overflow-wrap:break-word">${esc(
                          g.title
                        )}</span>
                      </label>
                      <div class="actions">
                        ${renderDeadlineBadge(g)}
                        <button type="button" class="btn small" data-edit-goal="${esc(g.id)}">${icon("Edit", 13)} Edit</button>
                        <button type="button" class="btn small danger" data-del-goal="${esc(g.id)}" aria-label="Delete goal">${icon("Trash", 13)}</button>
                      </div>
                    </div>
                    <div class="row" style="margin-top:12px;gap:12px">
                      <input type="range" min="0" max="100" step="5" value="${g.progress}" data-goal-progress="${esc(
                        g.id
                      )}" style="flex:1;accent-color:var(--accent-500)" aria-label="Goal progress percentage">
                      <strong class="small tabular text-accent" data-goal-pct style="min-width:40px;text-align:end">${
                        g.progress
                      }%</strong>
                    </div>
                  </div>`;
              })
              .join("") || '<div class="inner-tile small muted">No goals yet. Add your first 2027 intention above.</div>'
          }
        </div>
      </article>
    </div>
  `;

  const setNewGoalDeadline = (val) => {
    const inp = container.querySelector("#goalDeadline");
    const lbl = container.querySelector("#goalDeadlineLabel");
    if (inp) inp.value = val || "";
    if (lbl) lbl.textContent = val ? formatShortDate(val) : "Optional deadline";
  };

  container.querySelector("#pickGoalDeadlineBtn")?.addEventListener("click", () => {
    const cur = container.querySelector("#goalDeadline")?.value || "";
    store.openDatePicker?.({
      title: "Goal target deadline",
      initialValue: cur,
      allowClear: true,
      onConfirm: (dateKey) => setNewGoalDeadline(dateKey),
    });
  });

  container.querySelectorAll("[data-goal-deadline]").forEach((btn) => {
    btn.addEventListener("click", () => setNewGoalDeadline(btn.dataset.goalDeadline));
  });

  container.querySelectorAll("[data-pick-edit-goal-date]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const form = btn.closest("[data-edit-goal-form]");
      const inp = form?.querySelector("[name='deadline']");
      store.openDatePicker?.({
        title: "Edit goal deadline",
        initialValue: inp?.value || "",
        allowClear: true,
        onConfirm: (dateKey) => {
          if (inp) inp.value = dateKey || "";
          const span = btn.querySelector("span");
          if (span) span.textContent = dateKey ? formatShortDate(dateKey) : "No deadline";
        },
      });
    });
  });

  container.querySelector("#addGoalForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = container.querySelector("#goalTitle")?.value || "";
    const deadline = container.querySelector("#goalDeadline")?.value || "";
    if (store.addGoal({ title, deadline })) {
      container.querySelector("#goalTitle").value = "";
      setNewGoalDeadline("");
    }
  });

  container.querySelectorAll("[data-toggle-goal]").forEach((cb) => {
    cb.addEventListener("change", () => store.toggleGoalComplete(cb.dataset.toggleGoal));
  });

  container.querySelectorAll("[data-goal-progress]").forEach((slider) => {
    slider.addEventListener("input", () => {
      const label = slider.parentElement?.querySelector("[data-goal-pct]");
      if (label) label.textContent = `${slider.value}%`;
    });
    slider.addEventListener("change", () => {
      store.updateGoalProgress(slider.dataset.goalProgress, Number(slider.value));
    });
  });

  container.querySelectorAll("[data-edit-goal]").forEach((btn) => {
    btn.addEventListener("click", () => store.setEditingGoal(btn.dataset.editGoal));
  });

  container.querySelectorAll("[data-cancel-edit-goal]").forEach((btn) => {
    btn.addEventListener("click", () => store.setEditingGoal(null));
  });

  container.querySelectorAll("[data-edit-goal-form]").forEach((form) => {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const id = form.dataset.editGoalForm;
      const title = form.querySelector("[name='title']")?.value || "";
      const deadline = form.querySelector("[name='deadline']")?.value || "";
      store.updateGoalDetails(id, { title, deadline });
    });
  });

  container.querySelectorAll("[data-del-goal]").forEach((btn) => {
    btn.addEventListener("click", () => store.deleteGoal(btn.dataset.delGoal));
  });
}
