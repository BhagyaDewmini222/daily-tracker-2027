/**
 * Reminders View — Unified Dark Evil-Purple Design System
 * Uses the motioned Witch-Cat Arcane Time Picker instead of clunky datetime-local typing!
 */

import { sortReminders } from "../domain/algorithms.js";
import {
  getBackgroundNotificationCapabilities,
  getNotificationPermission,
  requestNotificationPermission,
  syncScheduleToServiceWorker,
} from "../services/notifications.js";
import { formatShortDate } from "../utils/date.js";
import { esc } from "../utils/format.js";
import { icon } from "./icons.js";
import { formatTime12, fromDatetimeLocal, pad2 } from "./timePicker.js";

function defaultReminderIso() {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  const roundedMin = Math.ceil(d.getMinutes() / 5) * 5;
  d.setMinutes(roundedMin, 0, 0);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(
    d.getHours()
  )}:${pad2(d.getMinutes())}`;
}

function formatReadableSchedule(isoVal) {
  const p = fromDatetimeLocal(isoVal);
  return `${formatShortDate(p.dateKey)} · ${formatTime12(p.hour12, p.minute, p.period)}`;
}

export function renderRemindersView(container, store) {
  const { state, ui } = store;
  const list = sortReminders(state.reminders);
  const doneCount = list.filter((r) => r.done).length;
  const perm = getNotificationPermission();
  const now = Date.now();

  if (!ui.reminderDraftAt) {
    ui.reminderDraftAt = defaultReminderIso();
  }

  const rows = list
    .map((r) => {
      if (ui.editingReminderId === r.id) {
        const editAt = ui.reminderEditAt || r.at;
        return `
          <form class="inner-tile stack-sm" data-edit-rem-form="${esc(r.id)}">
            <input class="field" name="text" value="${esc(r.text)}" maxlength="240" required>
            <input type="hidden" name="at" value="${esc(editAt)}">
            <div class="actions">
              <button type="button" class="time-trigger-btn tabular" style="flex:1" data-pick-edit-rem-time="${esc(
                r.id
              )}">
                ${icon("Clock", 15)}
                <span>${esc(formatReadableSchedule(editAt))}</span>
              </button>
              <button type="submit" class="btn small primary">Save</button>
              <button type="button" class="btn small" data-cancel-edit-rem>Cancel</button>
            </div>
          </form>`;
      }

      const dueMs = r.snoozedUntil || new Date(r.at).getTime();
      const isOverdue = !r.done && dueMs <= now;
      const statusBadge = r.done
        ? `<span class="badge badge-ok">Done</span>`
        : isOverdue
        ? `<span class="badge badge-danger">Due</span>`
        : r.snoozedUntil
        ? `<span class="badge badge-warn">Snoozed</span>`
        : `<span class="badge">Upcoming</span>`;

      return `
        <div class="task-row ${r.done ? "done" : ""}">
          <label class="row" style="flex:1;justify-content:flex-start;cursor:pointer;min-width:0">
            <input type="checkbox" data-rem-done="${esc(r.id)}" ${r.done ? "checked" : ""}>
            <div style="min-width:0">
              <span style="font-weight:600;overflow-wrap:break-word">${esc(r.text)}</span>
              <div class="xs muted tabular">${esc(new Date(dueMs).toLocaleString())}</div>
            </div>
          </label>
          <div class="actions">
            ${statusBadge}
            ${
              !r.done
                ? `<button type="button" class="btn small" data-rem-snooze="${esc(r.id)}" data-minutes="15">+15m</button>
                   <button type="button" class="btn small" data-rem-snooze="${esc(r.id)}" data-minutes="60">+1h</button>
                   <button type="button" class="btn small" data-edit-rem="${esc(r.id)}" aria-label="Edit reminder">${icon(
                     "Edit",
                     13
                   )}</button>`
                : ""
            }
            <button type="button" class="btn small danger" data-rem-del="${esc(r.id)}" aria-label="Delete reminder">${icon(
              "Trash",
              13
            )}</button>
          </div>
        </div>`;
    })
    .join("");

  container.innerHTML = `
    <div class="stack">
      <div class="page-header">
        <div>
          <h1 class="page-title">Reminders</h1>
          <p class="small muted" style="margin:0">Tap the Arcane Clock pill to pick date &amp; time effortlessly without typing.</p>
        </div>
        <span class="pill small" id="remNotifStatusPill">Alerts: ${esc(perm)}</span>
      </div>

      <article class="card">
        <form id="addReminderForm" class="stack-sm">
          <input id="remTextInput" class="field" placeholder="What should your familiar remind you about?" maxlength="240" value="${esc(
            ui.reminderDraftText || ""
          )}" required>

          <div class="actions">
            <button type="button" class="time-trigger-btn tabular" id="pickNewRemTimeBtn" style="flex:1">
              ${icon("Clock", 16)}
              <span>${esc(formatReadableSchedule(ui.reminderDraftAt))}</span>
            </button>
            <button type="submit" class="btn primary">${icon("Plus", 15)} Add reminder</button>
            <button type="button" class="btn" id="enableNotifBtn">
              ${icon("Reminders", 15)} ${perm === "granted" ? "Enabled ✓" : "Enable alerts"}
            </button>
          </div>

          <div class="quick-chips-row" aria-label="Quick reminder times">
            <button type="button" class="quick-chip" data-quick-rem="15">In 15 min</button>
            <button type="button" class="quick-chip" data-quick-rem="60">In 1 hour</button>
            <button type="button" class="quick-chip" data-quick-rem="180">In 3 hours</button>
            <button type="button" class="quick-chip" data-quick-rem-preset="tonight">Tonight 8:00 PM</button>
            <button type="button" class="quick-chip" data-quick-rem-preset="tomorrow">Tomorrow 8:00 AM</button>
          </div>
        </form>

        <div class="row wrap" style="margin-top:18px;margin-bottom:10px">
          <h2 class="card-title">Scheduled (${list.length})</h2>
          ${
            doneCount > 0
              ? `<button type="button" class="btn small" id="clearDoneRemBtn">Clear completed (${doneCount})</button>`
              : ""
          }
        </div>

        <div class="stack-sm">
          ${rows || '<div class="inner-tile small muted">No reminders scheduled yet.</div>'}
        </div>
      </article>
    </div>
  `;

  getBackgroundNotificationCapabilities().then((cap) => {
    const pill = container.querySelector("#remNotifStatusPill");
    const btn = container.querySelector("#enableNotifBtn");
    if (pill) {
      pill.textContent = cap.nativeAndroid
        ? cap.permission === "granted"
          ? `Android Alarms: On (${cap.pendingCount || 0} armed)`
          : `Android Alarms: ${cap.permission}`
        : `Device alerts: ${cap.permission}`;
    }
    if (btn && cap.permission === "granted") {
      btn.innerHTML = `${icon("Reminders", 15)} Enabled ✓`;
    }
  });

  const textInput = container.querySelector("#remTextInput");
  textInput?.addEventListener("input", () => {
    ui.reminderDraftText = textInput.value;
  });

  container.querySelector("#pickNewRemTimeBtn")?.addEventListener("click", () => {
    store.openTimePicker?.({
      mode: "datetime",
      title: "Schedule reminder",
      initialValue: ui.reminderDraftAt,
      onConfirm: (isoVal) => {
        ui.reminderDraftAt = isoVal;
        store.emit();
      },
    });
  });

  container.querySelectorAll("[data-quick-rem]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mins = Number(btn.dataset.quickRem) || 15;
      const dt = new Date(Date.now() + mins * 60 * 1000);
      ui.reminderDraftAt = `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}T${pad2(
        dt.getHours()
      )}:${pad2(dt.getMinutes())}`;
      store.emit();
    });
  });

  container.querySelectorAll("[data-quick-rem-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const d = new Date();
      if (btn.dataset.quickRemPreset === "tomorrow") {
        d.setDate(d.getDate() + 1);
        ui.reminderDraftAt = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T08:00`;
      } else {
        ui.reminderDraftAt = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T20:00`;
      }
      store.emit();
    });
  });

  container.querySelector("#addReminderForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = textInput?.value || "";
    const at = ui.reminderDraftAt;
    const ms = new Date(at).getTime();
    if (!text.trim() || !at || Number.isNaN(ms)) {
      store.notifyToast("Enter a reminder text and pick a date/time.", { tone: "error" });
      return;
    }
    if (ms < Date.now() - 60000) {
      store.notifyToast("Note: that time is in the past — it will trigger immediately.");
    }
    if (store.addReminder({ text, at })) {
      ui.reminderDraftText = "";
      ui.reminderDraftAt = defaultReminderIso();
    }
  });

  container.querySelector("#enableNotifBtn")?.addEventListener("click", async () => {
    const res = await requestNotificationPermission();
    if (res === "granted") {
      await syncScheduleToServiceWorker(store.state, store.ui);
      store.notifyToast("Device & background reminders enabled! 🐾✓");
    } else {
      store.notifyToast(`Notification permission: ${res}`);
    }
    store.emit();
  });

  container.querySelector("#clearDoneRemBtn")?.addEventListener("click", () => {
    store.clearCompletedReminders();
  });

  container.querySelectorAll("[data-rem-done]").forEach((cb) => {
    cb.addEventListener("change", () => store.toggleReminderDone(cb.dataset.remDone));
  });

  container.querySelectorAll("[data-rem-snooze]").forEach((btn) => {
    btn.addEventListener("click", () => {
      store.snoozeReminder(btn.dataset.remSnooze, Number(btn.dataset.minutes) || 15);
    });
  });

  container.querySelectorAll("[data-edit-rem]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const rem = state.reminders.find((x) => x.id === btn.dataset.editRem);
      ui.reminderEditAt = rem?.at || defaultReminderIso();
      store.setEditingReminder(btn.dataset.editRem);
    });
  });

  container.querySelectorAll("[data-pick-edit-rem-time]").forEach((btn) => {
    btn.addEventListener("click", () => {
      store.openTimePicker?.({
        mode: "datetime",
        title: "Reschedule reminder",
        initialValue: ui.reminderEditAt || defaultReminderIso(),
        onConfirm: (isoVal) => {
          ui.reminderEditAt = isoVal;
          store.emit();
        },
      });
    });
  });

  container.querySelectorAll("[data-cancel-edit-rem]").forEach((btn) => {
    btn.addEventListener("click", () => {
      ui.reminderEditAt = null;
      store.setEditingReminder(null);
    });
  });

  container.querySelectorAll("[data-edit-rem-form]").forEach((form) => {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const ok = store.updateReminder(form.dataset.editRemForm, {
        text: fd.get("text"),
        at: ui.reminderEditAt || fd.get("at"),
      });
      if (!ok) store.notifyToast("Enter valid reminder details.", { tone: "error" });
      else ui.reminderEditAt = null;
    });
  });

  container.querySelectorAll("[data-rem-del]").forEach((btn) => {
    btn.addEventListener("click", () => store.deleteReminder(btn.dataset.remDel));
  });
}
