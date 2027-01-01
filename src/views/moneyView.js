/**
 * Money Tracker View (LKR) — Unified Dark Evil-Purple Witch's Black Cat Design System
 */

import { computeFinanceSummary } from "../domain/algorithms.js";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "../domain/templates.js";
import { formatShortDate } from "../utils/date.js";
import { esc, formatLKR } from "../utils/format.js";
import { icon } from "./icons.js";

export function renderMoneyView(container, store) {
  const { state, ui } = store;
  const summary = computeFinanceSummary(state.transactions, ui.financeMonthFilter);

  const monthOptions = [
    `<option value="all" ${ui.financeMonthFilter === "all" ? "selected" : ""}>All time</option>`,
    ...summary.availableMonths.map(
      (m) => `<option value="${esc(m)}" ${ui.financeMonthFilter === m ? "selected" : ""}>${esc(m)}</option>`
    ),
  ].join("");

  const txRows = summary.transactions
    .map((tx) => {
      if (ui.editingTxId === tx.id) {
        const cats = tx.type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
        return `
          <form class="inner-tile" data-edit-tx-form="${esc(tx.id)}">
            <div class="bento-grid">
              <div class="span-4"><input class="field" name="desc" value="${esc(tx.desc)}" required></div>
              <div class="span-4"><input class="field" name="amount" type="number" step="0.01" min="0.01" value="${
                tx.amount
              }" required></div>
              <div class="span-4">
                <select class="field" name="category">
                  ${cats
                    .map((c) => `<option value="${esc(c)}" ${tx.category === c ? "selected" : ""}>${esc(c)}</option>`)
                    .join("")}
                </select>
              </div>
              <div class="span-4">
                <input type="hidden" name="date" value="${esc(tx.date)}" required>
                <button type="button" class="time-trigger-btn tabular" style="width:100%" data-pick-tx-date>
                  ${icon("Calendar", 14)}
                  <span>${esc(formatShortDate(tx.date))}</span>
                </button>
              </div>
              <div class="span-8 actions">
                <button type="submit" class="btn small primary">Save</button>
                <button type="button" class="btn small" data-cancel-edit-tx>Cancel</button>
              </div>
            </div>
          </form>`;
      }

      const isIncome = tx.type === "income";
      return `
        <div class="task-row">
          <div style="flex:1;min-width:140px">
            <strong>${esc(tx.desc)}</strong>
            <div class="xs muted">${esc(formatShortDate(tx.date))} · ${esc(tx.category)} · ${
              isIncome ? "Income" : "Expense"
            }</div>
          </div>
          <b class="tabular ${isIncome ? "text-ok" : "text-danger"}">${isIncome ? "+" : "-"}${formatLKR(tx.amount)}</b>
          <div class="actions nowrap">
            <button type="button" class="btn small" data-edit-tx="${esc(tx.id)}">${icon("Edit", 13)} Edit</button>
            <button type="button" class="btn small danger" data-del-tx="${esc(tx.id)}" aria-label="Delete transaction">${icon(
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
          <h1 class="page-title">Money</h1>
          <p class="small muted" style="margin:0">Track your LKR income, expenses, categories, and monthly savings.</p>
        </div>
        <div class="actions">
          <label class="small muted" for="financeFilter">Period:</label>
          <select id="financeFilter" class="field" style="width:auto">${monthOptions}</select>
        </div>
      </div>

      <div class="bento-grid">
        <article class="card span-4">
          <div class="small muted">Income</div>
          <div class="stat-value tabular text-ok" style="margin-top:6px">${formatLKR(summary.totalIncome)}</div>
        </article>

        <article class="card span-4">
          <div class="small muted">Expenses</div>
          <div class="stat-value tabular text-danger" style="margin-top:6px">${formatLKR(summary.totalExpense)}</div>
        </article>

        <article class="card span-4">
          <div class="small muted">Balance</div>
          <div class="stat-value tabular" style="margin-top:6px">${formatLKR(summary.balance)}</div>
          ${
            summary.totalIncome > 0
              ? `<div class="xs muted tabular" style="margin-top:4px">Savings rate: ${summary.savingsRate}%</div>`
              : ""
          }
        </article>

        <article class="card span-6">
          <div class="card-head">
            <div class="card-head-left">
              <span class="card-icon-badge" style="color:var(--status-success)">${icon("Plus", 17)}</span>
              <div>
                <h2 class="card-title">Add Income</h2>
                <p class="card-sub">Record incoming funds in LKR</p>
              </div>
            </div>
          </div>
          <form id="incomeForm" class="stack-sm">
            <input name="desc" class="field" placeholder="Description (e.g. Freelance project)" maxlength="200" required>
            <input name="amount" class="field" type="number" step="0.01" min="0.01" placeholder="Amount (LKR)" required>
            <div class="quick-chips-row" style="margin-top:0">
              ${[1000, 2500, 5000, 10000]
                .map((amt) => `<button type="button" class="quick-chip tabular" data-fill-amount="incomeForm|${amt}">Rs. ${amt.toLocaleString()}</button>`)
                .join("")}
            </div>
            <div class="actions">
              <select name="category" class="field" style="flex:1">
                ${INCOME_CATEGORIES.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}
              </select>
              <input name="date" type="hidden" value="${esc(ui.today)}" required>
              <button type="button" class="time-trigger-btn tabular" data-pick-tx-date aria-label="Choose income date">
                ${icon("Calendar", 14)}
                <span>${esc(formatShortDate(ui.today))}</span>
              </button>
            </div>
            <button type="submit" class="btn primary">Save income</button>
          </form>
        </article>

        <article class="card span-6">
          <div class="card-head">
            <div class="card-head-left">
              <span class="card-icon-badge" style="color:var(--status-danger)">${icon("Money", 17)}</span>
              <div>
                <h2 class="card-title">Add Expense</h2>
                <p class="card-sub">Record spending in LKR</p>
              </div>
            </div>
          </div>
          <form id="expenseForm" class="stack-sm">
            <input name="desc" class="field" placeholder="Description (e.g. Lunch, Books)" maxlength="200" required>
            <input name="amount" class="field" type="number" step="0.01" min="0.01" placeholder="Amount (LKR)" required>
            <div class="quick-chips-row" style="margin-top:0">
              ${[250, 500, 1000, 2500]
                .map((amt) => `<button type="button" class="quick-chip tabular" data-fill-amount="expenseForm|${amt}">Rs. ${amt.toLocaleString()}</button>`)
                .join("")}
            </div>
            <div class="actions">
              <select name="category" class="field" style="flex:1">
                ${EXPENSE_CATEGORIES.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("")}
              </select>
              <input name="date" type="hidden" value="${esc(ui.today)}" required>
              <button type="button" class="time-trigger-btn tabular" data-pick-tx-date aria-label="Choose expense date">
                ${icon("Calendar", 14)}
                <span>${esc(formatShortDate(ui.today))}</span>
              </button>
            </div>
            <button type="submit" class="btn primary">Save expense</button>
          </form>
        </article>

        ${
          summary.categoryBreakdown.length
            ? `<article class="card span-12">
                <h2 class="card-title" style="margin-bottom:12px">Expense Breakdown</h2>
                <div class="stack-sm">
                  ${summary.categoryBreakdown
                    .map(
                      (c) => `
                      <div>
                        <div class="row small" style="margin-bottom:5px">
                          <span>${esc(c.category)}</span>
                          <span class="tabular">${formatLKR(c.amount)} (${c.share}%)</span>
                        </div>
                        <div class="progress-track"><div class="progress-fill" style="width:${c.share}%"></div></div>
                      </div>`
                    )
                    .join("")}
                </div>
              </article>`
            : ""
        }

        <article class="card span-12">
          <h2 class="card-title" style="margin-bottom:12px">Transactions (${summary.transactions.length})</h2>
          <div class="stack-sm">
            ${txRows || '<div class="inner-tile small muted">No transactions for this period yet.</div>'}
          </div>
        </article>
      </div>
    </div>
  `;

  container.querySelector("#financeFilter")?.addEventListener("change", (e) => {
    store.setFinanceMonthFilter(e.target.value);
  });

  const bindTxForm = (formId, type) => {
    container.querySelector(formId)?.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const ok = store.addTransaction({
        type,
        desc: fd.get("desc"),
        amount: fd.get("amount"),
        category: fd.get("category"),
        date: fd.get("date"),
      });
      if (!ok) store.notifyToast("Enter a valid description and positive amount.", { tone: "error" });
    });
  };
  container.querySelectorAll("[data-fill-amount]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const [formId, val] = btn.dataset.fillAmount.split("|");
      const inp = container.querySelector(`#${formId} [name='amount']`);
      if (inp) inp.value = val;
    });
  });

  container.querySelectorAll("[data-pick-tx-date]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const form = btn.closest("form");
      const inp = form?.querySelector("[name='date']");
      store.openDatePicker?.({
        title: "Choose transaction date",
        initialValue: inp?.value || ui.today,
        onConfirm: (dateKey) => {
          if (inp && dateKey) inp.value = dateKey;
          const span = btn.querySelector("span");
          if (span && dateKey) span.textContent = formatShortDate(dateKey);
        },
      });
    });
  });

  bindTxForm("#incomeForm", "income");
  bindTxForm("#expenseForm", "expense");

  container.querySelectorAll("[data-edit-tx]").forEach((btn) => {
    btn.addEventListener("click", () => store.setEditingTransaction(btn.dataset.editTx));
  });

  container.querySelectorAll("[data-cancel-edit-tx]").forEach((btn) => {
    btn.addEventListener("click", () => store.setEditingTransaction(null));
  });

  container.querySelectorAll("[data-edit-tx-form]").forEach((form) => {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const ok = store.updateTransaction(form.dataset.editTxForm, {
        desc: fd.get("desc"),
        amount: fd.get("amount"),
        category: fd.get("category"),
        date: fd.get("date"),
      });
      if (!ok) store.notifyToast("Enter a valid description and positive amount.", { tone: "error" });
    });
  });

  container.querySelectorAll("[data-del-tx]").forEach((btn) => {
    btn.addEventListener("click", () => store.deleteTransaction(btn.dataset.delTx));
  });
}
