import test from "node:test";
import assert from "node:assert/strict";

import * as dateUtils from "../src/utils/date.js";
import * as fmtUtils from "../src/utils/format.js";
import {
  createDefaultState,
  isDayEmpty,
  MAX_BACKUP_BYTES,
  migrateAndSanitizeState,
  validateBackupPayload,
} from "../src/domain/schema.js";
import {
  instantiateTemplate,
  quoteForDate,
  TIMETABLE_TEMPLATES,
} from "../src/domain/templates.js";
import * as alg from "../src/domain/algorithms.js";
import { AppStore, PAGE_IDS, PAGES } from "../src/core/store.js";
import {
  clearLocalWorkspace,
  loadLocalWorkspace,
  loadWeatherCache,
  saveLocalWorkspace,
  saveWeatherCache,
  STORAGE_KEY,
} from "../src/services/storage.js";
import { renderHomeView } from "../src/views/homeView.js";
import { renderCalendarView } from "../src/views/calendarView.js";
import { renderProgressView } from "../src/views/progressView.js";
import { renderGoalsView } from "../src/views/goalsView.js";
import { renderHabitsView } from "../src/views/habitsView.js";
import { renderJournalView } from "../src/views/journalView.js";
import { renderMoodView } from "../src/views/moodView.js";
import { renderMoneyView } from "../src/views/moneyView.js";
import { renderRemindersView } from "../src/views/remindersView.js";
import { renderProfileView } from "../src/views/profileView.js";
import {
  renderChrome,
  renderConfirmModal,
  renderDueAlerts,
} from "../src/views/components.js";
import {
  formatTime12,
  formatTimeRange,
  fromDatetimeLocal,
  getTimeAura,
  parseTimeString,
  pointerOffsetToDial,
  shortestAngle,
  toDatetimeLocal,
} from "../src/views/timePicker.js";
import {
  askMinaBrain,
  evaluateLiveNotifications,
  generateMinaBeastCalmLine,
  generateMinaBeastLine,
  generateMinaBotherLine,
  generateMinaIdleThought,
  generateMinaPetResponse,
} from "../src/domain/minaBrain.js";
import {
  BEAST_PETS_TO_CALM,
  BEAST_TRIGGER_MS,
  BEAST_WARNING_MS,
  CAUGHT_STAY_MS,
  classifyMinaGesture,
  computeBeastStage,
  HOLD_TO_MOVE_MS,
  IDLE_TALK_MS,
} from "../src/views/catSpirit.js";

/* --- Minimal Storage Polyfill for Node testing --- */
function createMemoryStorage() {
  const map = new Map();
  return {
    get length() {
      return map.size;
    },
    key(i) {
      return [...map.keys()][i] ?? null;
    },
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    removeItem(k) {
      map.delete(k);
    },
    clear() {
      map.clear();
    },
  };
}

function mockElement() {
  return {
    innerHTML: "",
    textContent: "",
    disabled: false,
    title: "",
    classList: { toggle() {}, add() {}, remove() {} },
    setAttribute() {},
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    },
    addEventListener() {},
  };
}

test("1. Security: XSS escaping, prototype pollution, ID sanitization, and DoS caps", () => {
  // XSS escaping
  const payload = `<img src=x onerror="alert('xss')">&'test'`;
  const escaped = fmtUtils.esc(payload);
  assert.ok(!escaped.includes("<"));
  assert.ok(!escaped.includes(">"));
  assert.ok(!escaped.includes('"'));
  assert.ok(!escaped.includes("'"));
  assert.equal(
    escaped,
    "&lt;img src=x onerror=&quot;alert(&#39;xss&#39;)&quot;&gt;&amp;&#39;test&#39;"
  );

  // Prototype pollution attempt via JSON.parse
  const evilJson = JSON.parse(
    `{"__proto__":{"polluted":true},"days":{"__proto__":{"focus":"bad"},"constructor":{"focus":"bad"},"2027-01-01":{"focus":"clean"}},"habits":[{"id":"hb|pipe<script>","name":"Test","completedDates":["2027-01-01"]}]}`
  );
  const sanitized = migrateAndSanitizeState(evilJson);
  assert.equal({}.polluted, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(sanitized.days, "__proto__"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(sanitized.days, "constructor"), false);
  assert.equal(sanitized.days["2027-01-01"].focus, "clean");
  // IDs stripped of dangerous characters like | and < >
  assert.ok(!/[|<>]/.test(sanitized.habits[0].id));

  // DoS caps enforced (e.g. >150 routine items truncated safely)
  const hugeRoutine = Array.from({ length: 500 }, (_, i) => ({
    time: "08:00",
    task: `Task ${i}`,
  }));
  const capped = migrateAndSanitizeState({ routine: hugeRoutine });
  assert.equal(capped.routine.length, 150);

  // Oversized backup rejected before JSON.parse
  const store = new AppStore();
  const tooBig = "x".repeat(MAX_BACKUP_BYTES + 10);
  const res = store.importBackupJSON(tooBig);
  assert.equal(res.ok, false);
  assert.match(res.error, /too large/i);
});

test("2. Precision: Financial floating-point math produces exact LKR cents with zero drift", () => {
  const txs = [
    { id: "1", type: "income", desc: "A", amount: 0.1, category: "Other", date: "2027-01-01", createdAt: 1 },
    { id: "2", type: "income", desc: "B", amount: 0.2, category: "Other", date: "2027-01-01", createdAt: 2 },
    { id: "3", type: "expense", desc: "C", amount: 0.15, category: "Food & Drink", date: "2027-01-01", createdAt: 3 },
  ];
  const summary = alg.computeFinanceSummary(txs, "all");
  assert.equal(summary.totalIncome, 0.3);
  assert.equal(summary.totalExpense, 0.15);
  assert.equal(summary.balance, 0.15);
  assert.equal(fmtUtils.formatLKR(-1250.5), "-Rs. 1,250.50");
  assert.equal(fmtUtils.formatLKR(10000), "Rs. 10,000");

  // Reject negative, NaN, zero, or absurd amounts
  const store = new AppStore();
  assert.equal(store.addTransaction({ type: "income", desc: "Bad", amount: -100 }), false);
  assert.equal(store.addTransaction({ type: "income", desc: "Bad", amount: 0 }), false);
  assert.equal(store.addTransaction({ type: "income", desc: "Bad", amount: "abc" }), false);
  assert.equal(store.addTransaction({ type: "invalid", desc: "Bad", amount: 50 }), false);
  assert.equal(store.addTransaction({ type: "expense", desc: "Valid", amount: 250.75 }), true);
});

test("3. Store Reliability: Empty-day pruning, 1-click Undo, and Pre-Import Rollback", () => {
  globalThis.localStorage = createMemoryStorage();
  globalThis.sessionStorage = createMemoryStorage();
  clearLocalWorkspace();

  const store = new AppStore();
  store.ui.today = "2027-01-01";
  store.ui.selectedDate = "2027-01-01";

  // Set and clear mood -> empty day gets pruned cleanly
  store.setMood("Happy 😊", "2027-01-01");
  assert.ok(store.state.days["2027-01-01"]);
  store.setMood("Happy 😊", "2027-01-01"); // toggle off
  assert.equal(store.state.days["2027-01-01"], undefined);
  assert.equal(isDayEmpty(null), true);

  // Add quick task -> edit -> delete -> Undo restores it!
  store.addQuickTask("Read Biology", "2027-01-01");
  const qtId = store.state.days["2027-01-01"].quickTasks[0].id;
  assert.equal(store.editQuickTask(qtId, "Read Chemistry", "2027-01-01"), true);
  assert.equal(store.state.days["2027-01-01"].quickTasks[0].text, "Read Chemistry");

  store.deleteQuickTask(qtId, "2027-01-01");
  assert.equal(store.state.days["2027-01-01"], undefined);
  assert.equal(store.undoLastAction(), true);
  assert.equal(store.state.days["2027-01-01"].quickTasks[0].text, "Read Chemistry");

  // Habit delete + Undo
  store.addHabit("Run 5km");
  const hbId = store.state.habits[0].id;
  store.deleteHabit(hbId);
  assert.equal(store.state.habits.length, 0);
  store.undoLastAction();
  assert.equal(store.state.habits.length, 1);

  // Goal lifecycle + progress 100% auto-complete + delete + Undo
  store.addGoal({ title: "Finish syllabus", deadline: "2027-07-01" });
  const glId = store.state.goals[0].id;
  store.updateGoalProgress(glId, 100);
  assert.equal(store.state.goals[0].completed, true);
  store.toggleGoalComplete(glId);
  assert.equal(store.state.goals[0].completed, false);
  assert.equal(store.state.goals[0].progress, 90);
  store.updateGoalDetails(glId, { title: "Finish A/L syllabus", deadline: "2027-08-01" });
  assert.equal(store.state.goals[0].title, "Finish A/L syllabus");
  store.deleteGoal(glId);
  assert.equal(store.state.goals.length, 0);
  store.undoLastAction();
  assert.equal(store.state.goals.length, 1);

  // Backup import saves pre-import snapshot and allows rollback
  store.updateProfile({ name: "OriginalUser", targetYear: 2027 });
  const importRes = store.importBackupJSON(
    JSON.stringify({ profile: { name: "ImportedUser" }, habits: [] })
  );
  assert.equal(importRes.ok, true);
  assert.equal(store.state.profile.name, "ImportedUser");
  assert.equal(store.ui.hasPreImportBackup, true);

  assert.equal(store.restorePreImportBackup(), true);
  assert.equal(store.state.profile.name, "OriginalUser");
  assert.equal(store.state.habits.length, 1);
});

test("4. LocalStorage persistence, legacy v1 migration, and weather cache TTL", () => {
  globalThis.localStorage = createMemoryStorage();
  globalThis.sessionStorage = createMemoryStorage();

  // Seed legacy v1 key only
  localStorage.setItem("my2027_2027-01-01", JSON.stringify(["Wake up", "Workout"]));
  const loaded = loadLocalWorkspace();
  assert.equal(loaded.days["2027-01-01"].quickTasks.length, 2);
  assert.equal(loaded.days["2027-01-01"].quickTasks[0].done, true);
  assert.ok(localStorage.getItem(STORAGE_KEY));

  // Save & reload roundtrip
  loaded.profile.name = "Tester";
  assert.equal(saveLocalWorkspace(loaded).ok, true);
  const reloaded = loadLocalWorkspace();
  assert.equal(reloaded.profile.name, "Tester");

  // Weather cache valid vs expired
  saveWeatherCache({ tempC: 29, description: "Clear sky ☀️", fetchedAt: Date.now() });
  assert.equal(loadWeatherCache().tempC, 29);

  saveWeatherCache({ tempC: 29, description: "Old", fetchedAt: Date.now() - 20 * 60 * 1000 });
  assert.equal(loadWeatherCache(), null);
});

test("5. Full Reminders lifecycle: add, edit, due detection, snooze, complete, clear completed", () => {
  globalThis.localStorage = createMemoryStorage();
  const store = new AppStore();

  assert.equal(store.addReminder({ text: "Study Physics", at: "2027-01-01T10:00" }), true);
  assert.equal(store.addReminder({ text: "", at: "2027-01-01T10:00" }), false);
  assert.equal(store.addReminder({ text: "Bad date", at: "not-a-date" }), false);

  const remId = store.state.reminders[0].id;
  assert.equal(
    store.updateReminder(remId, { text: "Study Organic Chem", at: "2027-01-01T10:30" }),
    true
  );
  assert.equal(store.state.reminders[0].text, "Study Organic Chem");

  // Trigger due
  const due = alg.getDueReminders(store.state.reminders, new Date("2027-01-01T11:00").getTime());
  assert.equal(due.length, 1);
  store.markRemindersNotified(due);
  assert.equal(store.ui.dueAlerts.length, 1);
  assert.equal(store.state.reminders[0].notified, true);

  // Snooze clears banner and resets notified
  store.snoozeReminder(remId, 60);
  assert.equal(store.ui.dueAlerts.length, 0);
  assert.equal(store.state.reminders[0].notified, false);
  assert.ok(store.state.reminders[0].snoozedUntil > Date.now());

  // Mark done & clear completed (with Undo)
  store.toggleReminderDone(remId);
  assert.equal(store.state.reminders[0].done, true);
  store.clearCompletedReminders();
  assert.equal(store.state.reminders.length, 0);
  store.undoLastAction();
  assert.equal(store.state.reminders.length, 1);
});

test("6. Navigation stack, confirm modal, routine reorder, silent journal autosave, and templates", () => {
  globalThis.localStorage = createMemoryStorage();
  const store = new AppStore();

  // All templates instantiate cleanly with unique IDs
  for (const key of Object.keys(TIMETABLE_TEMPLATES)) {
    const items = instantiateTemplate(key);
    const ids = new Set(items.map((x) => x.id));
    assert.equal(ids.size, items.length);
  }
  assert.ok(quoteForDate("2027-01-01").length > 5);

  // Navigation stack
  store.navigate("Goals");
  store.navigate("Money");
  assert.equal(store.ui.page, "Money");
  store.goBack();
  assert.equal(store.ui.page, "Goals");
  store.goBack();
  assert.equal(store.ui.page, "Home");

  // Confirm modal flow
  let confirmed = false;
  store.requestConfirm({
    title: "Test?",
    message: "Proceed?",
    onConfirm: () => {
      confirmed = true;
    },
  });
  assert.ok(store.ui.confirmModal);
  store.resolveConfirm(true);
  assert.equal(confirmed, true);
  assert.equal(store.ui.confirmModal, null);

  // Silent journal autosave saves to state & storage without emitting UI re-render
  let renderCount = 0;
  store.subscribe(() => {
    renderCount += 1;
  });
  store.setReflection("Auto-saved thought", "2027-01-01", { silent: true });
  assert.equal(renderCount, 0);
  assert.equal(store.state.days["2027-01-01"].reflection, "Auto-saved thought");

  // Routine draft reorder
  store.startEditingRoutine();
  store.applyRoutineTemplate("student");
  const firstTask = store.ui.routineDraft[0].task;
  const secondTask = store.ui.routineDraft[1].task;
  store.moveRoutineDraftRow(0, 1);
  assert.equal(store.ui.routineDraft[0].task, secondTask);
  assert.equal(store.ui.routineDraft[1].task, firstTask);
  store.saveRoutineDraft();
  assert.equal(store.state.routine[0].task, secondTask);
});

test("7. All 10 views + Chrome + XSS payload safety render cleanly without errors", () => {
  globalThis.localStorage = createMemoryStorage();
  const store = new AppStore();

  // Inject XSS strings into every user-editable text field
  const xss = `<script>window.__hacked=1</script>"'&`;
  store.updateProfile({ name: xss, targetYear: 2027 });
  store.startEditingRoutine();
  store.ui.routineDraft = [{ id: "rt_x", time: xss, task: xss }];
  store.saveRoutineDraft();
  store.addQuickTask(xss);
  store.setDailyFocus(xss);
  store.setReflection(xss);
  store.setMood(xss);
  store.addHabit(xss);
  store.addGoal({ title: xss, deadline: "2027-06-01" });
  store.addTransaction({ type: "income", desc: xss, amount: 1000, category: xss });
  store.addTransaction({ type: "expense", desc: xss, amount: 500, category: xss });
  store.addReminder({ text: xss, at: "2027-01-01T20:00" });

  const views = {
    Home: renderHomeView,
    Calendar: renderCalendarView,
    Progress: renderProgressView,
    Goals: renderGoalsView,
    Habits: renderHabitsView,
    Journal: renderJournalView,
    Mood: renderMoodView,
    Money: renderMoneyView,
    Reminders: renderRemindersView,
    Profile: renderProfileView,
  };

  assert.equal(PAGES.length, 10);
  for (const page of PAGE_IDS) {
    store.ui.page = page;
    const el = mockElement();
    views[page](el, store);
    assert.ok(el.innerHTML.length > 80, `${page} rendered too little HTML`);
    assert.ok(
      !el.innerHTML.includes("<script>window.__hacked"),
      `Unescaped XSS script found in ${page}!`
    );
    assert.ok(!el.innerHTML.includes("undefined"), `Found 'undefined' in ${page}`);
    assert.ok(!el.innerHTML.includes("NaN"), `Found 'NaN' in ${page}`);
  }

  // Also test chrome components (Desktop Sidebar + Mobile Bottom Nav + More Sheet)
  const chromeEls = {
    sidebarEl: mockElement(),
    drawerBackdropEl: mockElement(),
    bottomNavEl: mockElement(),
    moreSheetEl: mockElement(),
    menuBtnEl: mockElement(),
    backBtnMobileEl: mockElement(),
    mobileSyncMiniEl: mockElement(),
  };
  store.toggleMoreMenu(true);
  renderChrome(store, chromeEls);
  assert.ok(chromeEls.sidebarEl.innerHTML.includes("Settings"));
  assert.ok(chromeEls.moreSheetEl.innerHTML.includes("Settings"));
  assert.ok(!chromeEls.sidebarEl.innerHTML.includes("<script>window.__hacked"));

  const modalEl = mockElement();
  store.requestConfirm({ title: xss, message: xss, onConfirm: () => {} });
  renderConfirmModal(store, modalEl);
  assert.ok(!modalEl.innerHTML.includes("<script>window.__hacked"));

  const alertEl = mockElement();
  store.ui.dueAlerts.push({ id: "rm_1", text: xss, at: "2027-01-01T20:00" });
  renderDueAlerts(store, alertEl);
  assert.ok(!alertEl.innerHTML.includes("<script>window.__hacked"));
  assert.ok(alertEl.innerHTML.includes("+1h"));
});

test("9. D1 Widgets: Water hydration, Photo security, Cat poses, Arcane score, XP Level, Carryover & Upcoming", () => {
  globalThis.localStorage = createMemoryStorage();
  const store = new AppStore();
  store.ui.today = "2027-01-10";
  store.ui.selectedDate = "2027-01-10";

  // Water glasses set + toggle decrement
  store.setWaterCount(5, "2027-01-10");
  assert.equal(store.state.days["2027-01-10"].water, 5);
  store.setWaterCount(5, "2027-01-10"); // clicking same glass decrements to 4
  assert.equal(store.state.days["2027-01-10"].water, 4);

  // Photo of the day rejects malicious SVG/JS data URLs, accepts valid JPEG data URL
  assert.equal(store.setDayPhoto("javascript:alert(1)"), false);
  assert.equal(store.setDayPhoto("data:image/svg+xml;base64,PHN2Zz4="), false);
  assert.equal(store.setDayPhoto("data:image/jpeg;base64,/9j/4AAQSkZJRg=="), true);
  assert.equal(store.state.days["2027-01-10"].photo, "data:image/jpeg;base64,/9j/4AAQSkZJRg==");

  // Cat pose validation
  store.setCatPose("stargazing");
  assert.equal(store.state.profile.catPose, "stargazing");
  store.setCatPose("invalid_pose");
  assert.equal(store.state.profile.catPose, "stargazing");

  // Carryover unfinished tasks from yesterday -> bring to today
  store.addQuickTask("Finish physics notes", "2027-01-09");
  const carry = alg.getUnfinishedCarryoverTasks(store.state, "2027-01-10");
  assert.equal(carry.length, 1);
  assert.equal(store.bringCarryoverTasksToToday(), 1);
  assert.equal(alg.getUnfinishedCarryoverTasks(store.state, "2027-01-10").length, 0);
  assert.equal(store.state.days["2027-01-10"].quickTasks[0].text, "Finish physics notes");

  // Arcane score & Level XP computation
  store.toggleQuickTask(store.state.days["2027-01-10"].quickTasks[0].id, "2027-01-10");
  store.addHabit("Meditate");
  store.toggleHabit(store.state.habits[0].id, "2027-01-10");
  store.setMood("Amazing 😍", "2027-01-10");

  const score = alg.computeArcaneScore(store.state, "2027-01-10", "2027-01-10");
  // Checklist 100% (35) + Habits 100% (30) + Water 4/8=50% (10) + Mood 100% (15) = 90
  assert.equal(score.score, 90);
  assert.equal(score.bestStreak, 1);

  const lvl = alg.computeUserLevel(store.state);
  assert.ok(lvl.xp > 0);
  assert.equal(lvl.level, 1);

  // Upcoming items within next 7 days
  store.addGoal({ title: "Mock Exam", deadline: "2027-01-14" });
  store.addReminder({ text: "Submit form", at: "2027-01-12T09:00" });
  const upcoming = alg.getUpcomingItems(store.state, "2027-01-10", 7);
  assert.equal(upcoming.length, 2);
  assert.equal(upcoming[0].kind, "reminder");
  assert.equal(upcoming[1].kind, "goal");

  // Ambient witch forest motion toggle persists
  assert.equal(store.state.profile.ambientMotion, true);
  store.toggleAmbientMotion();
  assert.equal(store.state.profile.ambientMotion, false);
  store.toggleAmbientMotion(true);
  assert.equal(store.state.profile.ambientMotion, true);
});

test("10. Arcane Time Picker parsing, range formatting, datetime-local roundtrip, and time auras", () => {
  assert.equal(formatTime12(7, 5, "AM"), "07:05 AM");
  assert.equal(formatTime12(12, 0, "PM"), "12:00 PM");

  // Single time parse
  const p1 = parseTimeString("05:30 AM");
  assert.equal(p1.hasEnd, false);
  assert.deepEqual(p1.start, { hour12: 5, minute: 30, period: "AM" });

  // Same-period range parse ("07:30–09:30 AM")
  const p2 = parseTimeString("07:30–09:30 AM");
  assert.equal(p2.hasEnd, true);
  assert.deepEqual(p2.start, { hour12: 7, minute: 30, period: "AM" });
  assert.deepEqual(p2.end, { hour12: 9, minute: 30, period: "AM" });
  assert.equal(formatTimeRange(p2.start, p2.end), "07:30–09:30 AM");

  // Cross-period range parse ("10:00 AM–12:00 PM")
  const p3 = parseTimeString("10:00 AM–12:00 PM");
  assert.equal(p3.hasEnd, true);
  assert.equal(formatTimeRange(p3.start, p3.end), "10:00 AM–12:00 PM");

  // 24h string parse
  const p4 = parseTimeString("18:45");
  assert.deepEqual(p4.start, { hour12: 6, minute: 45, period: "PM" });

  // Datetime-local roundtrip
  const dt = fromDatetimeLocal("2027-03-15T20:15");
  assert.equal(dt.dateKey, "2027-03-15");
  assert.equal(dt.hour12, 8);
  assert.equal(dt.minute, 15);
  assert.equal(dt.period, "PM");
  assert.equal(toDatetimeLocal(dt.dateKey, dt.hour12, dt.minute, dt.period), "2027-03-15T20:15");

  // Time-of-day dynamic aura classification
  assert.equal(getTimeAura(6, "AM").cls, "aura-dawn");
  assert.equal(getTimeAura(11, "AM").cls, "aura-day");
  assert.equal(getTimeAura(6, "PM").cls, "aura-twilight");
  assert.equal(getTimeAura(11, "PM").cls, "aura-night");

  // Shortest-path angle interpolation across 12 o'clock (350° -> 10° moves +20°, NEVER -340°!)
  assert.equal(shortestAngle(350, 10), 370);
  assert.equal(shortestAngle(10, 350), -10);
  assert.equal(shortestAngle(90, 180), 180);

  // Pointer drag math around dial center (top=12/00, right=3/15, bottom=6/30, left=9/45)
  assert.equal(pointerOffsetToDial(0, -80, "hour").value, 12);
  assert.equal(pointerOffsetToDial(80, 0, "hour").value, 3);
  assert.equal(pointerOffsetToDial(0, 80, "hour").value, 6);
  assert.equal(pointerOffsetToDial(-80, 0, "hour").value, 9);
  assert.equal(pointerOffsetToDial(80, 0, "minute").value, 15);
  assert.equal(pointerOffsetToDial(0, 80, "minute").value, 30);
  assert.equal(pointerOffsetToDial(-80, 0, "minute").value, 45);
});

test("12. Mina self-thinking brain: 4s idle thoughts, bother mode, petting, Q&A, and live smart notifications", () => {
  globalThis.localStorage = createMemoryStorage();
  const store = new AppStore();
  store.ui.today = "2027-01-10";
  store.ui.selectedDate = "2027-01-10";

  // 1. Empty timetable idle thought & anti-repetition memory
  const memory = { recentIds: [], turnCount: 0 };
  const t1 = generateMinaIdleThought(store.state, store.ui, memory, new Date("2027-01-10T10:00:00"));
  assert.ok(t1.text.length > 10);
  assert.equal(t1.decision.priority, "setup");

  // 2. Bothering & petting affection progression
  const bother = generateMinaBotherLine(2);
  assert.match(bother, /Luka/i);
  const petBefore = store.state.profile.mina.affection;
  const petAfter = store.petMina();
  assert.equal(petAfter, petBefore + 1);
  assert.ok(generateMinaPetResponse(petAfter).length > 15);

  // 3. Interactive "Ask Mina" brain handles emotional, LKR budget, joke, and study prompts
  store.addTransaction({ type: "income", desc: "Freelance", amount: 20000, date: "2027-01-05" });
  store.addTransaction({ type: "expense", desc: "Books", amount: 5000, category: "Study & Books", date: "2027-01-06" });
  const rMoney = askMinaBrain("check my money budget", store.state, store.ui);
  assert.match(rMoney.reply, /15,000/);

  const rSad = askMinaBrain("I feel so stressed and want to give up", store.state, store.ui);
  assert.match(rSad.reply, /never give up/i);
  assert.equal(rSad.decision.target, "Mood");

  const rJoke = askMinaBrain("tell me a funny joke", store.state, store.ui);
  assert.ok(rJoke.reply.length > 15);

  // 4. Smart Live Notifications evaluator catches missing hydration, streak guard, goal deadline, and evening check-in
  store.addHabit("Meditation");
  store.toggleHabit(store.state.habits[0].id, "2027-01-09"); // 1-day active streak, not done yet on Jan 10!
  store.addGoal({ title: "Submit A/L form", deadline: "2027-01-10" });
  const sentKeys = new Set();
  const eveningNow = new Date("2027-01-10T20:00:00");
  const notices = evaluateLiveNotifications(store.state, store.ui, eveningNow, sentKeys);
  const kinds = new Set(notices.map((n) => n.kind));
  assert.equal(kinds.has("water"), true);
  assert.equal(kinds.has("streak"), true);
  assert.equal(kinds.has("goal"), true);
  assert.equal(kinds.has("checkin"), true);

  // Deduplication prevents repeating already-sent notices
  for (const n of notices) sentKeys.add(n.key);
  const secondPass = evaluateLiveNotifications(store.state, store.ui, eveningNow, sentKeys);
  assert.equal(secondPass.length, 0);

  // 5. Mobile density & notification preferences persist
  assert.equal(store.state.profile.mobileDensity, "compact");
  store.setMobileDensity("cozy");
  assert.equal(store.state.profile.mobileDensity, "cozy");
  store.updateNotificationPrefs({ sound: false });
  assert.equal(store.state.profile.notifications.sound, false);
});

test("13. Mina exact gesture rules (1s hold-move, quick drag-pet, double-tap menu, 10s catch, short sentences) & mobile timeline", () => {
  assert.equal(IDLE_TALK_MS, 4000);
  assert.equal(HOLD_TO_MOVE_MS, 1000);
  assert.equal(CAUGHT_STAY_MS, 10000);

  // Hold >= 1000ms -> move mode
  assert.equal(classifyMinaGesture({ elapsedMs: 1050, moveDistPx: 40, isSecondTapWithinWindow: false }), "move");
  // Drag without holding 1s -> pet Mina!
  assert.equal(classifyMinaGesture({ elapsedMs: 320, moveDistPx: 25, isSecondTapWithinWindow: false }), "pet");
  // Double tap -> open Mina menu!
  assert.equal(classifyMinaGesture({ elapsedMs: 120, moveDistPx: 2, isSecondTapWithinWindow: true }), "open-menu");
  // Single tap -> catch Mina (10s calm stay)
  assert.equal(classifyMinaGesture({ elapsedMs: 120, moveDistPx: 2, isSecondTapWithinWindow: false }), "catch-tap");

  // Ensure Mina's responses are strictly concise (short 1-2 sentences, <= 165 chars)
  const store = new AppStore();
  store.ui.today = "2027-01-10";
  store.ui.selectedDate = "2027-01-10";
  for (let i = 0; i < 6; i++) {
    const t = generateMinaIdleThought(store.state, store.ui, { recentIds: [], turnCount: i }, new Date("2027-01-10T15:00:00"));
    assert.ok(t.text.length <= 165, `Mina thought too long (${t.text.length}): ${t.text}`);
  }
  assert.ok(generateMinaBotherLine(2).length <= 150);
  assert.ok(generateMinaPetResponse(4).length <= 150);

  // Verify Home renders the clickable vertical ritual timeline & mobile routine editor cards cleanly
  store.startEditingRoutine();
  store.applyRoutineTemplate("student");
  const editEl = mockElement();
  renderHomeView(editEl, store);
  assert.ok(editEl.innerHTML.includes("routine-edit-card"));
  assert.ok(editEl.innerHTML.includes("data-draft-pick-time"));

  store.saveRoutineDraft();
  const viewEl = mockElement();
  renderHomeView(viewEl, store);
  assert.ok(viewEl.innerHTML.includes("ritual-timeline"));
  assert.ok(viewEl.innerHTML.includes("timeline-item"));
  assert.ok(viewEl.innerHTML.includes("toggle-tt-expand"));
});

test("14. Mina 1-minute Wild Beast Rampage escalation, 5-pet calming & Witch Branch Calendar framing", () => {
  assert.equal(BEAST_WARNING_MS, 45000);
  assert.equal(BEAST_TRIGGER_MS, 60000);
  assert.equal(BEAST_PETS_TO_CALM, 5);

  // Before 60s -> inactive
  const pre = computeBeastStage({ ignoredMs: 59000, beastPets: 0 });
  assert.equal(pre.active, false);
  assert.equal(pre.scale, 1);

  // At 60s -> active beast, grows larger as time passes!
  const s1 = computeBeastStage({ ignoredMs: 60000, beastPets: 0, isMobile: false });
  const s2 = computeBeastStage({ ignoredMs: 74000, beastPets: 0, isMobile: false });
  assert.equal(s1.active, true);
  assert.ok(s2.scale > s1.scale, `Expected beast to grow (${s2.scale} > ${s1.scale})`);

  // Mobile max scale capped cleanly so Mina remains easy to rub/pet on small screens
  const mobMax = computeBeastStage({ ignoredMs: 120000, beastPets: 0, isMobile: true });
  assert.ok(mobMax.scale <= 1.82);

  // Petting shrinks Mina progressively and 5 pets calms her completely!
  const petted = computeBeastStage({ ignoredMs: 74000, beastPets: 3, isMobile: false });
  assert.ok(petted.scale < s2.scale);
  const calmed = computeBeastStage({ ignoredMs: 74000, beastPets: 5, isMobile: false });
  assert.equal(calmed.active, false);
  assert.equal(calmed.calmed, true);
  assert.equal(calmed.scale, 1);

  // Beast lines stay punchy (1-2 sentences)
  assert.ok(generateMinaBeastLine(0).length <= 150);
  assert.ok(generateMinaBeastCalmLine(2, 5).includes("2/5"));
  assert.match(generateMinaBeastCalmLine(5, 5), /restored/i);

  // Calendar renders inside Witch Tree Branch Mode frame
  globalThis.localStorage = createMemoryStorage();
  const store = new AppStore();
  const calEl = mockElement();
  renderCalendarView(calEl, store);
  assert.ok(calEl.innerHTML.includes("calendar-grid-frame"));
  assert.ok(calEl.innerHTML.includes("cal-day"));
});

test("11. Black Cat Spirit decision engine prioritizes setup, carryover, focus, tasks, habits, water & journal", () => {
  globalThis.localStorage = createMemoryStorage();
  const store = new AppStore();
  store.ui.today = "2027-01-10";
  store.ui.selectedDate = "2027-01-10";

  // 1. Empty timetable -> recommends building timetable first
  let rec = alg.decideNextAction(store.state, store.ui);
  assert.equal(rec.priority, "setup");
  assert.equal(rec.actionType, "open-timetable");

  // 2. Build timetable via openTimetableBuilder + save -> recommends setting focus
  store.openTimetableBuilder();
  assert.equal(store.ui.editingRoutine, true);
  store.ui.routineDraft = [{ id: "rt_1", time: "08:00 AM", task: "Study Physics" }];
  store.saveRoutineDraft();

  rec = alg.decideNextAction(store.state, store.ui);
  assert.equal(rec.priority, "focus");

  // 3. Set focus -> recommends next unchecked timetable ritual
  store.setDailyFocus("Finish Chapter 2", "2027-01-10");
  rec = alg.decideNextAction(store.state, store.ui);
  assert.equal(rec.priority, "task");
  assert.match(rec.title, /Study Physics/);

  // 4. Complete task -> recommends hydration
  store.toggleRoutineTask("rt_1", "2027-01-10");
  rec = alg.decideNextAction(store.state, store.ui);
  assert.equal(rec.priority, "water");

  // 5. Meet water goal, log mood, write reflection -> complete!
  store.setWaterCount(8, "2027-01-10");
  store.setMood("Amazing 😍", "2027-01-10");
  store.setReflection("Done for today!", "2027-01-10");
  rec = alg.decideNextAction(store.state, store.ui);
  assert.equal(rec.priority, "complete");
});

test("8. Date edge cases: month rollovers, year boundaries, and midnight math", () => {
  assert.equal(dateUtils.isValidMonthKey("2027-01"), true);
  assert.equal(dateUtils.isValidMonthKey("2027-13"), false);
  assert.equal(dateUtils.getMonthDateKeys(2027, 1).length, 28); // Feb 2027
  assert.equal(dateUtils.getMonthDateKeys(2028, 1).length, 29); // Feb 2028
  assert.equal(dateUtils.isPastDate("2026-12-31", "2027-01-01"), true);
  assert.equal(dateUtils.isPastDate("2027-01-01", "2027-01-01"), false);
  assert.ok(dateUtils.msUntilNextMidnight(new Date(2027, 0, 1, 23, 59, 59)) >= 1000);
});
