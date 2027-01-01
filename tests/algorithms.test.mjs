import test from "node:test";
import assert from "node:assert/strict";

import {
  addDays,
  dayOfYear,
  daysInYear,
  daysLeftInYear,
  diffDays,
  isValidDateKey,
} from "../src/utils/date.js";
import {
  createDefaultState,
  migrateAndSanitizeState,
  validateBackupPayload,
} from "../src/domain/schema.js";
import {
  computeFinanceSummary,
  computeHabitStats,
  computeMonthlyAnalytics,
  computeWeeklyAnalytics,
  computeYearAnalytics,
  getDaySummary,
  getDueReminders,
  getJournalEntries,
  getMoodHistory,
  sortGoals,
  toggleHabitDate,
} from "../src/domain/algorithms.js";
import { AppStore } from "../src/core/store.js";

test("date utilities handle local calendar math, leap years, and invalid dates", () => {
  assert.equal(isValidDateKey("2027-01-01"), true);
  assert.equal(isValidDateKey("2027-02-29"), false); // 2027 is not a leap year
  assert.equal(isValidDateKey("2028-02-29"), true); // 2028 is a leap year
  assert.equal(daysInYear(2027), 365);
  assert.equal(daysInYear(2028), 366);
  assert.equal(addDays("2027-01-01", -1), "2026-12-31");
  assert.equal(addDays("2027-12-31", 1), "2028-01-01");
  assert.equal(diffDays("2027-01-01", "2027-01-10"), 9);
  assert.equal(dayOfYear("2027-01-01", 2027), 1);
  assert.equal(dayOfYear("2027-12-31", 2027), 365);
  assert.equal(daysLeftInYear("2027-01-01", 2027), 365);
  assert.equal(daysLeftInYear("2027-12-31", 2027), 1);
  assert.equal(daysLeftInYear("2028-01-01", 2027), 0);
});

test("duplicate task names in routine do not collide or exceed 100%", () => {
  const state = createDefaultState();
  state.routine = [
    { id: "rt_1", time: "09:30 AM", task: "Break" },
    { id: "rt_2", time: "03:30 PM", task: "Break" },
    { id: "rt_3", time: "07:30 AM", task: "Study" },
  ];
  state.days["2027-01-01"] = {
    routineDoneIds: ["rt_1", "rt_1"], // even if duplicated raw
    routineSnapshot: null,
    quickTasks: [{ id: "qt_1", text: "Break", done: false }],
    reflection: "",
    focus: "",
    mood: "",
  };

  const summary = getDaySummary(state, "2027-01-01", "2027-01-01");
  assert.equal(summary.total, 4);
  assert.equal(summary.completed, 1);
  assert.equal(summary.percent, 25);
  assert.equal(summary.routineTasks[0].done, true);
  assert.equal(summary.routineTasks[1].done, false);
  assert.equal(summary.quickTasks[0].done, false);
});

test("editing timetable never wipes quick tasks and preserves historical past-day snapshots", () => {
  const store = new AppStore();
  store.ui.today = "2027-01-10";
  store.ui.selectedDate = "2027-01-10";

  // Setup initial routine + check one routine item + add a quick task
  store.startEditingRoutine();
  store.ui.routineDraft = [
    { id: "rt_a", time: "07:00 AM", task: "Study" },
    { id: "rt_b", time: "08:00 AM", task: "Workout" },
  ];
  store.saveRoutineDraft();
  store.toggleRoutineTask("rt_a", "2027-01-10");
  store.addQuickTask("Buy notebooks", "2027-01-10");

  // Also record activity on a past day
  store.toggleRoutineTask("rt_b", "2027-01-05");

  // Now edit routine on Jan 10 (remove Workout, add Reading)
  store.startEditingRoutine();
  store.ui.routineDraft = [
    { id: "rt_a", time: "07:00 AM", task: "Study" },
    { id: "rt_c", time: "09:00 PM", task: "Reading" },
  ];
  store.saveRoutineDraft();

  const todaySummary = getDaySummary(store.state, "2027-01-10", "2027-01-10");
  assert.equal(todaySummary.quickTasks.length, 1);
  assert.equal(todaySummary.quickTasks[0].text, "Buy notebooks");
  assert.equal(todaySummary.routineTasks.length, 2);
  assert.equal(todaySummary.routineTasks[0].done, true); // rt_a preserved!

  // Past day (Jan 5) retains its original snapshot (Study + Workout)
  const pastSummary = getDaySummary(store.state, "2027-01-05", "2027-01-10");
  assert.equal(pastSummary.routineTasks.length, 2);
  assert.equal(pastSummary.routineTasks[1].task, "Workout");
  assert.equal(pastSummary.routineTasks[1].done, true);
});

test("habit streak engine accurately resets missed streaks, preserves active streaks, and unlocks milestones", () => {
  // Completed 7 consecutive days ending yesterday (2027-01-09); today is 2027-01-10
  const habit = {
    id: "hb_1",
    name: "Meditation",
    completedDates: [
      "2027-01-03",
      "2027-01-04",
      "2027-01-05",
      "2027-01-06",
      "2027-01-07",
      "2027-01-08",
      "2027-01-09",
    ],
    createdAt: 0,
  };

  // Still alive on 2027-01-10 before checking in today!
  const sAlive = computeHabitStats(habit, "2027-01-10");
  assert.equal(sAlive.doneToday, false);
  assert.equal(sAlive.currentStreak, 7);
  assert.equal(sAlive.bestStreak, 7);
  assert.equal(sAlive.unlockedMilestones.length, 1);
  assert.equal(sAlive.unlockedMilestones[0].days, 7);

  // Check in today -> streak becomes 8
  habit.completedDates = toggleHabitDate(habit.completedDates, "2027-01-10");
  const sChecked = computeHabitStats(habit, "2027-01-10");
  assert.equal(sChecked.doneToday, true);
  assert.equal(sChecked.currentStreak, 8);
  assert.equal(sChecked.bestStreak, 8);

  // If user skips 2 days (now 2027-01-12) -> currentStreak resets to 0, bestStreak stays 8!
  const sBroken = computeHabitStats(habit, "2027-01-12");
  assert.equal(sBroken.currentStreak, 0);
  assert.equal(sBroken.bestStreak, 8);
  assert.equal(sBroken.unlockedMilestones.length, 1); // 7-day badge remains earned
});

test("monthly and weekly progress analytics only count their respective ranges", () => {
  const state = createDefaultState();
  state.routine = [
    { id: "rt_1", time: "08:00", task: "Study" },
    { id: "rt_2", time: "10:00", task: "Practice" },
  ];
  // Jan activity
  state.days["2027-01-01"] = {
    routineDoneIds: ["rt_1", "rt_2"],
    routineSnapshot: state.routine,
    quickTasks: [],
    reflection: "Great first day",
    focus: "Start strong",
    mood: "Amazing 😍",
  };
  // Feb activity
  state.days["2027-02-02"] = {
    routineDoneIds: ["rt_1"],
    routineSnapshot: state.routine,
    quickTasks: [],
    reflection: "",
    focus: "",
    mood: "Happy 😊",
  };

  const jan = computeMonthlyAnalytics(state, 2027, 0, "2027-02-05");
  assert.equal(jan.activeDays, 1);
  assert.equal(jan.totalCompleted, 2);
  assert.equal(jan.avgActivePercent, 100);
  assert.equal(jan.bestDay.dateKey, "2027-01-01");
  assert.equal(jan.moodCounts["Amazing 😍"], 1);

  const feb = computeMonthlyAnalytics(state, 2027, 1, "2027-02-05");
  assert.equal(feb.activeDays, 1);
  assert.equal(feb.totalCompleted, 1);
  assert.equal(feb.avgActivePercent, 50);

  const year = computeYearAnalytics(state, "2027-02-05", 2027);
  assert.equal(year.activeDays, 2);
  assert.equal(year.totalCompleted, 3);
  assert.equal(year.journalCount, 1);

  const week = computeWeeklyAnalytics(state, "2027-02-05");
  assert.equal(week.activeDays, 1);
  assert.equal(week.tasksCompleted, 1);
});

test("finance summary calculates LKR totals, savings rate, categories, sorting, and month filter", () => {
  const txs = [
    { id: "1", type: "income", desc: "Salary", amount: 50000, category: "Salary", date: "2027-01-05", createdAt: 1 },
    { id: "2", type: "expense", desc: "Books", amount: 4500, category: "Study & Books", date: "2027-01-08", createdAt: 2 },
    { id: "3", type: "expense", desc: "Lunch", amount: 1500, category: "Food & Drink", date: "2027-02-01", createdAt: 3 },
  ];

  const all = computeFinanceSummary(txs, "all");
  assert.equal(all.totalIncome, 50000);
  assert.equal(all.totalExpense, 6000);
  assert.equal(all.balance, 44000);
  assert.equal(all.savingsRate, 88);
  assert.equal(all.transactions[0].id, "3"); // newest date first
  assert.deepEqual(all.availableMonths, ["2027-02", "2027-01"]);

  const jan = computeFinanceSummary(txs, "2027-01");
  assert.equal(jan.totalIncome, 50000);
  assert.equal(jan.totalExpense, 4500);
  assert.equal(jan.balance, 45500);
  assert.equal(jan.transactions.length, 2);
});

test("legacy backup migration upgrades v1/v3 data cleanly and rejects malformed files", () => {
  const legacyBackup = {
    profile: { name: "Bhagya" },
    routine: [
      { time: "07:30 AM", task: "A/L Study" },
      { time: "09:30 AM", task: "Break" },
    ],
    days: {
      "2027-01-01": {
        tasks: ["A/L Study", "Break", "Extra Quick Task"],
        done: ["A/L Study", "Extra Quick Task"],
        reflection: "Day 1 done!",
      },
    },
    habits: [{ name: "Workout", streak: 3, total: 3, lastDone: "2027-01-03" }],
    goals: [{ title: "Pass A/L", deadline: "2027-08-15", progress: 40 }],
    notes: { "2027-01-02": "Legacy note only" },
    focus: { "2027-01-01": "Finish Physics ch.1" },
    moods: { "2027-01-01": "Happy 😊" },
    income: [{ desc: "Freelance", amount: 12000, date: "2027-01-01" }],
    expenses: [{ desc: "Coffee", amount: 850, date: "2027-01-01" }],
    reminders: [{ text: "Revise formulas", at: "2027-01-01T18:00", notified: false }],
  };

  const res = validateBackupPayload(legacyBackup);
  assert.equal(res.valid, true);
  const s = res.state;
  assert.equal(s.profile.name, "Bhagya");
  assert.equal(s.routine.length, 2);
  assert.equal(s.days["2027-01-01"].routineDoneIds.length, 1);
  assert.equal(s.days["2027-01-01"].quickTasks.length, 1);
  assert.equal(s.days["2027-01-01"].quickTasks[0].done, true);
  assert.equal(s.days["2027-01-01"].focus, "Finish Physics ch.1");
  assert.equal(s.days["2027-01-01"].mood, "Happy 😊");
  assert.equal(s.days["2027-01-02"].reflection, "Legacy note only");
  assert.deepEqual(s.habits[0].completedDates, ["2027-01-01", "2027-01-02", "2027-01-03"]);
  assert.equal(s.goals[0].progress, 40);
  assert.equal(s.transactions.length, 2);
  assert.equal(s.reminders.length, 1);

  // Reject malformed payloads cleanly
  assert.equal(validateBackupPayload(null).valid, false);
  assert.equal(validateBackupPayload([1, 2, 3]).valid, false);
  assert.equal(validateBackupPayload({ random: "garbage" }).valid, false);

  // Sanitize corrupted field types without crashing
  const resilient = migrateAndSanitizeState({
    routine: "not-an-array",
    habits: [{ name: "" }, { name: "Read", completedDates: ["invalid-date", "2027-01-01"] }],
    goals: [null, { title: "Valid Goal", progress: 150 }],
  });
  assert.deepEqual(resilient.routine, []);
  assert.equal(resilient.habits.length, 1);
  assert.deepEqual(resilient.habits[0].completedDates, ["2027-01-01"]);
  assert.equal(resilient.goals[0].progress, 100);
  assert.equal(resilient.goals[0].completed, true);
});

test("goals sorting, journal search, mood history, and due reminders work accurately", () => {
  const goals = sortGoals(
    [
      { id: "1", title: "Done goal", deadline: "2027-01-02", progress: 100, completed: true, createdAt: 1 },
      { id: "2", title: "Later goal", deadline: "2027-05-01", progress: 20, completed: false, createdAt: 2 },
      { id: "3", title: "Urgent goal", deadline: "2027-01-05", progress: 10, completed: false, createdAt: 3 },
    ],
    "2027-01-03"
  );
  assert.equal(goals[0].id, "3");
  assert.equal(goals[0].daysRemaining, 2);
  assert.equal(goals[2].id, "1"); // completed sorted last

  const state = createDefaultState();
  state.days["2027-01-01"] = {
    routineDoneIds: [],
    routineSnapshot: null,
    quickTasks: [],
    reflection: "Studied physics today",
    focus: "",
    mood: "Happy 😊",
  };
  state.days["2027-01-02"] = {
    routineDoneIds: [],
    routineSnapshot: null,
    quickTasks: [],
    reflection: "Martial arts training",
    focus: "",
    mood: "Happy 😊",
  };

  assert.equal(getJournalEntries(state, "physics").length, 1);
  assert.equal(getJournalEntries(state, "").length, 2);
  const mood = getMoodHistory(state, "2027-01");
  assert.equal(mood.total, 2);
  assert.equal(mood.summary[0].share, 100);

  const now = new Date("2027-01-01T12:00:00").getTime();
  const due = getDueReminders(
    [
      { id: "r1", text: "Past", at: "2027-01-01T11:30", notified: false, done: false, snoozedUntil: null },
      { id: "r2", text: "Future", at: "2027-01-01T15:00", notified: false, done: false, snoozedUntil: null },
      { id: "r3", text: "Already done", at: "2027-01-01T10:00", notified: false, done: true, snoozedUntil: null },
      { id: "r4", text: "Snoozed future", at: "2027-01-01T10:00", notified: false, done: false, snoozedUntil: now + 60000 },
    ],
    now
  );
  assert.equal(due.length, 1);
  assert.equal(due[0].id, "r1");
});
