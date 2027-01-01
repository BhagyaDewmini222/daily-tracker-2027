import test from "node:test";
import assert from "node:assert/strict";

import { AppStore } from "../src/core/store.js";
import { createDefaultState } from "../src/domain/schema.js";
import {
  analyzeHabitIntelligence,
  computeFullIntelligenceSnapshot,
  computeMomentumIndex,
  computeSmartPriorityQueue,
  detectBurnoutRisk,
  forecastGoalCompletion,
  forecastMonthlyFinance,
} from "../src/domain/intelligence.js";
import { askLukaBrain } from "../src/domain/minaBrain.js";
import { renderHomeView } from "../src/views/homeView.js";
import { renderProgressView } from "../src/views/progressView.js";

function createMemoryStorage() {
  const map = new Map();
  return {
    get length() { return map.size; },
    key(i) { return [...map.keys()][i] ?? null; },
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); },
    clear() { map.clear(); },
  };
}

function mockElement() {
  return {
    innerHTML: "",
    textContent: "",
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {},
  };
}

test("INTEL 1: Empty workspace produces clean zero-NaN intelligence defaults", () => {
  const empty = createDefaultState();
  const snap = computeFullIntelligenceSnapshot(empty, { today: "2027-01-15" }, new Date(2027, 0, 15, 10, 0));
  assert.equal(snap.momentum.grade, "New");
  assert.equal(snap.momentum.momentumScore, 0);
  assert.equal(snap.burnout.level, "low");
  assert.equal(snap.habits.overallAdherence, 0);
  assert.equal(snap.finance.projectedMonthBalance, 0);
  assert.ok(snap.priorityQueue.length >= 1);
  assert.equal(snap.priorityQueue[0].actionType, "open-timetable");
});

test("INTEL 2: Exponential Momentum detects rising trend & Grade S consistency", () => {
  globalThis.localStorage = createMemoryStorage();
  const store = new AppStore();
  store.ui.today = "2027-01-20";
  store.ui.selectedDate = "2027-01-20";
  store.startEditingRoutine();
  store.ui.routineDraft = [
    { id: "rt_1", time: "07:00 AM", task: "Study" },
    { id: "rt_2", time: "05:00 PM", task: "Workout" },
  ];
  store.saveRoutineDraft();

  // Prior week (Jan 7-13): low completion (~35%)
  for (let d = 7; d <= 13; d++) {
    const dk = `2027-01-${String(d).padStart(2, "0")}`;
    store.setWaterCount(2, dk);
    store.setMood("Tired 😴", dk);
  }
  // Current week (Jan 14-20): high completion (100% + 8 water + Happy!)
  for (let d = 14; d <= 20; d++) {
    const dk = `2027-01-${String(d).padStart(2, "0")}`;
    store.toggleRoutineTask("rt_1", dk);
    store.toggleRoutineTask("rt_2", dk);
    store.setWaterCount(8, dk);
    store.setMood("Amazing 😍", dk);
  }

  const mom = computeMomentumIndex(store.state, "2027-01-20");
  assert.equal(mom.grade, "S");
  assert.ok(mom.momentumScore >= 90);
  assert.equal(mom.trend, "rising");
  assert.ok(mom.trendDelta > 30);
});

test("INTEL 3: Burnout detector flags heavy mood streak + carryover pile-up", () => {
  globalThis.localStorage = createMemoryStorage();
  const store = new AppStore();
  store.ui.today = "2027-01-15";

  for (const dk of ["2027-01-12", "2027-01-13", "2027-01-14", "2027-01-15"]) {
    store.setMood("Stressed 😤", dk);
    store.addQuickTask(`Unfinished ${dk}`, dk === "2027-01-15" ? "2027-01-11" : dk);
  }
  store.addQuickTask("Extra backlog", "2027-01-14");

  const b = detectBurnoutRisk(store.state, "2027-01-15");
  assert.equal(b.level, "high");
  assert.ok(b.score >= 55);
  assert.ok(b.signals.length >= 2);
});

test("INTEL 4: Habit resilience, weekday pattern, critical streak risk & goal velocity forecast", () => {
  globalThis.localStorage = createMemoryStorage();
  const store = new AppStore();
  store.ui.today = "2027-01-15";

  store.addHabit("Deep Study");
  const hb = store.state.habits[0];
  for (const dk of ["2027-01-12", "2027-01-13", "2027-01-14"]) {
    store.toggleHabit(hb.id, dk); // 3-day active streak, NOT done on Jan 15!
  }

  const hIntel = analyzeHabitIntelligence(store.state, "2027-01-15", new Date(2027, 0, 15, 19, 0));
  assert.equal(hIntel.mostAtRisk.name, "Deep Study");
  assert.equal(hIntel.mostAtRisk.risk, "critical");
  assert.equal(hIntel.mostAtRisk.currentStreak, 3);
  assert.equal(hIntel.strongest.resiliencePct, 10);

  // Goals velocity
  store.addGoal({ title: "Overdue Task", deadline: "2027-01-10" });
  store.addGoal({ title: "Urgent Exam", deadline: "2027-01-20" });
  store.updateGoalProgress(store.state.goals[1].id, 20); // 80% left over 5 days -> 16%/day -> critical!
  store.addGoal({ title: "Steady Year Goal", deadline: "2027-12-31" });
  store.updateGoalProgress(store.state.goals[2].id, 10);

  const gf = forecastGoalCompletion(store.state, "2027-01-15");
  assert.equal(gf.find((g) => g.title === "Overdue Task").status, "overdue");
  const urgent = gf.find((g) => g.title === "Urgent Exam");
  assert.equal(urgent.status, "critical");
  assert.equal(urgent.requiredDailyPct, 16);
  assert.equal(gf.find((g) => g.title === "Steady Year Goal").status, "on-track");
});

test("INTEL 5: Monthly LKR Burn-Rate Projection & Priority Queue + Luka Brain + Mobile Views", () => {
  globalThis.localStorage = createMemoryStorage();
  const store = new AppStore();
  store.ui.today = "2027-01-10"; // Day 10 of 31-day Jan
  store.ui.selectedDate = "2027-01-10";

  store.addTransaction({ type: "income", desc: "Salary", amount: 100000, category: "Income", date: "2027-01-01" });
  store.addTransaction({ type: "expense", desc: "Rent", amount: 20000, category: "Bills & Rent", date: "2027-01-02" });
  store.addTransaction({ type: "expense", desc: "Groceries", amount: 10000, category: "Food & Drink", date: "2027-01-05" });

  // Spent 30,000 in 10 days -> 3,000/day -> projected 31 * 3,000 = 93,000 -> projected balance = +7,000!
  const fin = forecastMonthlyFinance(store.state.transactions, "2027-01-10");
  assert.equal(fin.dailyBurnRate, 3000);
  assert.equal(fin.projectedMonthExpense, 93000);
  assert.equal(fin.projectedMonthBalance, 7000);
  assert.equal(fin.heavyCategoryAlert, true);
  assert.equal(fin.topCategory.name, "Bills & Rent");

  // Priority queue & Luka intelligence answers
  const pq = computeSmartPriorityQueue(store.state, store.ui, new Date(2027, 0, 10, 15, 0));
  assert.ok(pq.length >= 1 && pq.length <= 3);

  const rMom = askLukaBrain("analyze my momentum grade", store.state, store.ui);
  assert.match(rMom.reply, /Momentum/i);
  const rFin = askLukaBrain("forecast my month end burn rate", store.state, store.ui);
  assert.match(rFin.reply, /7,000/);

  // Home & Progress views render Smart Command Strip & Predictive Briefing cleanly
  const homeEl = mockElement();
  renderHomeView(homeEl, store);
  assert.ok(homeEl.innerHTML.includes("smartCommandCard"));
  assert.ok(homeEl.innerHTML.includes("mobile-snap-strip"));
  assert.ok(!homeEl.innerHTML.includes("NaN"));
  assert.ok(!homeEl.innerHTML.includes("undefined"));

  const progEl = mockElement();
  renderProgressView(progEl, store);
  assert.ok(progEl.innerHTML.includes("Luka Predictive Intelligence"));
  assert.ok(progEl.innerHTML.includes("Month-End LKR Forecast"));
  assert.ok(!progEl.innerHTML.includes("NaN"));
  assert.ok(!progEl.innerHTML.includes("undefined"));
});
