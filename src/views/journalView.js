/**
 * Journal View — Unified Dark Evil-Purple Witch's Black Cat Design System
 * Includes smooth 700ms debounced auto-save without losing cursor or focus.
 */

import { getDayRecord, getJournalEntries } from "../domain/algorithms.js";
import { formatReadableDate, formatShortDate } from "../utils/date.js";
import { esc } from "../utils/format.js";
import { icon } from "./icons.js";

let autoSaveTimer = null;

export function renderJournalView(container, store) {
  const { state, ui } = store;
  const activeDate = ui.selectedDate;
  const day = getDayRecord(state, activeDate);
  const currentText = day.reflection || "";
  const words = currentText.trim() ? currentText.trim().split(/\s+/).length : 0;
  const entries = getJournalEntries(state, ui.journalSearch);

  container.innerHTML = `
    <div class="stack">
      <div class="page-header">
        <div>
          <h1 class="page-title">Journal</h1>
          <p class="small muted" style="margin:0">${esc(formatReadableDate(activeDate))}</p>
        </div>
        <div class="actions">
          <button type="button" id="journalDatePickBtn" class="time-trigger-btn tabular" aria-label="Select journal date">
            ${icon("Calendar", 15)}
            <span>${esc(formatShortDate(activeDate))}</span>
          </button>
          ${
            activeDate !== ui.today
              ? `<button type="button" class="btn small" data-action="journal-today">Today</button>`
              : ""
          }
        </div>
      </div>

      <article class="card">
        <div class="quick-chips-row" style="margin-top:0;margin-bottom:10px" aria-label="Quick reflection prompts">
          ${[
            "What went well today:\n",
            "One lesson I learned:\n",
            "Grateful for:\n",
            "Tomorrow's intention:\n",
          ]
            .map(
              (prompt) =>
                `<button type="button" class="quick-chip" data-journal-prompt="${esc(prompt)}">+ ${esc(
                  prompt.replace(":\n", "")
                )}</button>`
            )
            .join("")}
        </div>
        <textarea id="journalText" class="field" rows="9" placeholder="Write your thoughts, wins, and lessons for ${esc(
          activeDate
        )}…">${esc(currentText)}</textarea>

        <div class="row wrap" style="margin-top:12px">
          <div class="actions">
            <span class="small muted tabular" id="journalWordCount">${words} words</span>
            <span class="small muted" id="journalSaveStatus">· Saved</span>
          </div>
          <button type="button" id="saveJournalBtn" class="btn primary">${icon("Check", 15)} Save entry</button>
        </div>
      </article>

      <article class="card">
        <div class="card-head">
          <div class="card-head-left">
            <span class="card-icon-badge">${icon("Journal", 17)}</span>
            <div>
              <h2 class="card-title">Past Entries (${entries.length})</h2>
              <p class="card-sub">Search your grimoire by keyword or date</p>
            </div>
          </div>
          <input id="journalSearchInput" class="field" style="max-width:250px" placeholder="Search entries…" value="${esc(
            ui.journalSearch
          )}">
        </div>

        <div class="stack-sm">
          ${
            entries
              .map(
                (entry) => `
                <button type="button" class="journal-item ${
                  entry.dateKey === activeDate ? "active" : ""
                }" data-open-entry="${entry.dateKey}">
                  <div class="row wrap" style="margin-bottom:4px">
                    <strong>${esc(formatShortDate(entry.dateKey))}</strong>
                    <span class="xs muted tabular">${entry.mood ? esc(entry.mood) + " · " : ""}${
                  entry.wordCount
                } words</span>
                  </div>
                  <p class="small muted" style="margin:0">${esc(entry.text.slice(0, 170))}${
                  entry.text.length > 170 ? "…" : ""
                }</p>
                </button>`
              )
              .join("") || '<div class="inner-tile small muted">No saved journal entries match your filter yet.</div>'
          }
        </div>
      </article>
    </div>
  `;

  const textEl = container.querySelector("#journalText");
  const countEl = container.querySelector("#journalWordCount");
  const statusEl = container.querySelector("#journalSaveStatus");

  const flushSilentSave = () => {
    if (autoSaveTimer) {
      clearTimeout(autoSaveTimer);
      autoSaveTimer = null;
    }
    if (!textEl) return;
    store.setReflection(textEl.value, activeDate, { silent: true });
    if (statusEl) statusEl.textContent = "· Auto-saved ✓";
  };

  textEl?.addEventListener("input", () => {
    const w = textEl.value.trim() ? textEl.value.trim().split(/\s+/).length : 0;
    if (countEl) countEl.textContent = `${w} words`;
    if (statusEl) statusEl.textContent = "· Typing…";
    if (autoSaveTimer) clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(flushSilentSave, 700);
  });

  textEl?.addEventListener("blur", flushSilentSave);

  container.querySelectorAll("[data-journal-prompt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!textEl) return;
      const prefix = textEl.value.trim() ? `${textEl.value.trimEnd()}\n\n` : "";
      textEl.value = `${prefix}${btn.dataset.journalPrompt}`;
      textEl.focus();
      textEl.dispatchEvent(new Event("input"));
    });
  });

  container.querySelector("#saveJournalBtn")?.addEventListener("click", () => {
    if (autoSaveTimer) {
      clearTimeout(autoSaveTimer);
      autoSaveTimer = null;
    }
    store.setReflection(textEl?.value || "", activeDate, { silent: false });
  });

  container.querySelector("#journalDatePickBtn")?.addEventListener("click", () => {
    flushSilentSave();
    store.openDatePicker?.({
      title: "Jump to journal date",
      initialValue: activeDate,
      onConfirm: (dateKey) => {
        if (dateKey) store.selectDate(dateKey);
      },
    });
  });

  container.querySelector("[data-action='journal-today']")?.addEventListener("click", () => {
    flushSilentSave();
    store.jumpToToday();
  });

  let searchTimer = null;
  container.querySelector("#journalSearchInput")?.addEventListener("input", (e) => {
    const val = e.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      flushSilentSave();
      store.setJournalSearch(val);
      const nextInp = container.querySelector("#journalSearchInput");
      if (nextInp) {
        nextInp.focus();
        nextInp.setSelectionRange(val.length, val.length);
      }
    }, 180);
  });

  container.querySelectorAll("[data-open-entry]").forEach((btn) => {
    btn.addEventListener("click", () => {
      flushSilentSave();
      store.selectDate(btn.dataset.openEntry);
    });
  });
}
