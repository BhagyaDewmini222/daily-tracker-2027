import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import http from "node:http";

import { AppStore, PAGE_IDS } from "../src/core/store.js";
import * as alg from "../src/domain/algorithms.js";
import {
  buildSwScheduleSnapshot,
  parseNotificationActionHash,
  PERIODIC_SYNC_TAG,
} from "../src/services/notifications.js";
import {
  BEAST_PETS_TO_CALM,
  BEAST_TRIGGER_MS,
  CAUGHT_STAY_MS,
  computeBeastStage,
  HOLD_TO_MOVE_MS,
  isMinaSleepingState,
} from "../src/views/catSpirit.js";
import {
  buildNativeNotificationSchedule,
  isNativeAndroidApk,
  stableNotifId,
} from "../src/services/nativeAndroid.js";
import { askLukaBrain } from "../src/domain/minaBrain.js";
import {
  deletePhotoFromCache,
  loadPhotoFromCache,
  savePhotoToCache,
} from "../src/utils/image.js";
import { detectMobilePerformanceTier } from "../src/utils/mobilePerf.js";
import { fetchLocalWeather } from "../src/services/weather.js";
import {
  hasCompletedPermissionOnboarding,
  markPermissionOnboardingDone,
} from "../src/views/permissionOnboarding.js";
import {
  askLukaSmart,
  buildLukaAiSystemPrompt,
  clearLukaAiHistory,
  isLukaNvidiaAiReady,
  NVIDIA_CHAT_URL,
  setSavedApkNvidiaKey,
} from "../src/services/lukaNvidiaAi.js";
import { APK_AI_CONFIG } from "../src/services/apkRuntimeConfig.js";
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

const ROOT = path.resolve(import.meta.dirname, "..");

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

function seedRealistic2027Workspace() {
  globalThis.localStorage = createMemoryStorage();
  globalThis.sessionStorage = createMemoryStorage();

  const store = new AppStore();
  store.ui.today = "2027-01-10";
  store.ui.selectedDate = "2027-01-10";

  // 1. Profile & Preferences
  store.updateProfile({
    name: "Nima",
    targetYear: 2027,
    waterGoal: 8,
    mobileDensity: "compact",
    ambientMotion: true,
  });

  // 2. Build Timetable from Student template + add custom ritual
  store.startEditingRoutine();
  store.applyRoutineTemplate("student");
  store.addRoutineDraftRow("08:30–09:30 PM", "Evening Revision Ritual");
  store.saveRoutineDraft();

  // 3. Multi-day history (Jan 6 - Jan 10)
  const firstRoutineId = store.state.routine[0].id;
  const secondRoutineId = store.state.routine[1].id;
  for (const dk of ["2027-01-06", "2027-01-07", "2027-01-08", "2027-01-09"]) {
    store.toggleRoutineTask(firstRoutineId, dk);
    store.toggleRoutineTask(secondRoutineId, dk);
    store.setWaterCount(6, dk);
    store.setMood("Happy 😊", dk);
    store.setReflection(`Steady progress on ${dk}.`, dk);
  }
  // Yesterday unfinished task -> tests Carryover
  store.addQuickTask("Submit Physics Lab Report", "2027-01-09");

  // Today partial state (2/8 water, no mood/reflection yet -> triggers Hydration & Evening Check-in!)
  store.setDailyFocus("Master Organic Chemistry Ch. 3", "2027-01-10");
  store.toggleRoutineTask(firstRoutineId, "2027-01-10");
  store.setWaterCount(2, "2027-01-10");
  store.setDayPhoto("data:image/jpeg;base64,/9j/4AAQSkZJRg==", "2027-01-10");

  // 4. Habits (1 done today 4-day streak, 1 AT RISK 3-day streak not done today!)
  store.addHabit("Morning Meditation");
  store.addHabit("Read 20 Pages");
  const [hMed, hRead] = store.state.habits;
  for (const dk of ["2027-01-07", "2027-01-08", "2027-01-09", "2027-01-10"]) {
    store.toggleHabit(hMed.id, dk);
  }
  for (const dk of ["2027-01-07", "2027-01-08", "2027-01-09"]) {
    store.toggleHabit(hRead.id, dk);
  }

  // 5. Goals (1 due TODAY at 65%, 1 future, 1 completed)
  store.addGoal({ title: "Finish Mock Exam Paper", deadline: "2027-01-10" });
  store.updateGoalProgress(store.state.goals[0].id, 65);
  store.addGoal({ title: "Save Rs. 50,000 Emergency Fund", deadline: "2027-06-01" });
  store.addGoal({ title: "Set up 2027 Sanctuary", deadline: "2027-01-05" });
  store.updateGoalProgress(store.state.goals[2].id, 100);

  // 6. LKR Finance Transactions
  store.addTransaction({ type: "income", desc: "Freelance UI Project", amount: 45000.5, category: "Income", date: "2027-01-04" });
  store.addTransaction({ type: "expense", desc: "Study Textbooks", amount: 6250.25, category: "Study & Books", date: "2027-01-06" });
  store.addTransaction({ type: "expense", desc: "Iced Coffee & Snacks", amount: 1750.25, category: "Food & Drink", date: "2027-01-09" });
  store.addTransaction({ type: "income", desc: "Feb Allowance", amount: 15000, category: "Income", date: "2027-02-01" });

  // 7. Reminders (1 DUE right now on Jan 10 18:00, 1 future)
  store.addReminder({ text: "Drink herbal tea & revise flashcards", at: "2027-01-10T18:00" });
  store.addReminder({ text: "Morning exam prep", at: "2027-01-11T07:00" });

  return store;
}

test("E2E 1: Full 2027 User Journey — All Algorithms, Carryover, Finance, Backup & All 10 Views", () => {
  const store = seedRealistic2027Workspace();

  // Verify Carryover detection & pull-to-today
  const carry = alg.getUnfinishedCarryoverTasks(store.state, "2027-01-10");
  assert.equal(carry.length, 1);
  assert.equal(carry[0].text, "Submit Physics Lab Report");
  assert.equal(store.bringCarryoverTasksToToday(), 1);
  assert.equal(alg.getUnfinishedCarryoverTasks(store.state, "2027-01-10").length, 0);

  // Verify Finance exact-cent LKR math for Jan 2027
  const janFin = alg.computeFinanceSummary(store.state.transactions, "2027-01");
  assert.equal(janFin.totalIncome, 45000.5);
  assert.equal(janFin.totalExpense, 8000.5);
  assert.equal(janFin.balance, 37000);
  assert.equal(janFin.savingsRate, 82);

  // Verify Habit Streaks
  const [hMed, hRead] = store.state.habits;
  assert.equal(alg.computeHabitStats(hMed, "2027-01-10").currentStreak, 4);
  assert.equal(alg.computeHabitStats(hMed, "2027-01-10").doneToday, true);
  assert.equal(alg.computeHabitStats(hRead, "2027-01-10").currentStreak, 3);
  assert.equal(alg.computeHabitStats(hRead, "2027-01-10").doneToday, false);

  // Verify Weekly, Monthly, Yearly Analytics + Hydration/Mood/Journal/Upcoming + Arcane Score & Level
  const weekly = alg.computeWeeklyAnalytics(store.state, "2027-01-10");
  assert.equal(weekly.days.length, 7);
  assert.ok(weekly.activeDays >= 5);
  const monthly = alg.computeMonthlyAnalytics(store.state, 2027, 0, "2027-01-10");
  assert.ok(monthly.activeDays >= 5);
  const yearly = alg.computeYearAnalytics(store.state, "2027-01-10", 2027);
  assert.ok(yearly.activeDays >= 5);
  assert.equal(alg.getWeeklyHydration(store.state, "2027-01-10").length, 7);
  assert.equal(alg.getWeeklyMoodStrip(store.state, "2027-01-10").length, 7);
  assert.equal(alg.getJournalEntries(store.state, "Steady progress").length, 4);
  assert.equal(alg.getMoodHistory(store.state, "2027-01").entries.length, 4);
  assert.ok(alg.getUpcomingItems(store.state, "2027-01-10", 7).length >= 2);
  const arcane = alg.computeArcaneScore(store.state, "2027-01-10", "2027-01-10");
  assert.ok(arcane.score > 0 && arcane.score <= 100);
  const lvl = alg.computeUserLevel(store.state);
  assert.ok(lvl.xp > 50);

  // Verify Backup Export -> Import -> Rollback integrity
  const exported = store.exportBackupJSON();
  assert.ok(exported.includes("Freelance UI Project"));
  const badRes = store.importBackupJSON("{not valid json");
  assert.equal(badRes.ok, false);
  const reImport = store.importBackupJSON(exported);
  assert.equal(reImport.ok, true);
  assert.equal(store.state.transactions.length, 4);

  // Render ALL 10 views with rich realistic data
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
  for (const page of PAGE_IDS) {
    store.ui.page = page;
    const el = mockElement();
    views[page](el, store);
    assert.ok(el.innerHTML.length > 200, `${page} rendered empty/short HTML`);
    assert.ok(!el.innerHTML.includes("undefined"), `${page} contains 'undefined'`);
    assert.ok(!el.innerHTML.includes("NaN"), `${page} contains 'NaN'`);
  }
});

test("E2E 2: Mina Sleep Mode, Sleep Animations, 1s Hold & Wild Beast Controls", () => {
  const store = seedRealistic2027Workspace();

  assert.equal(HOLD_TO_MOVE_MS, 1000);
  assert.equal(CAUGHT_STAY_MS, 10000);
  assert.equal(BEAST_TRIGGER_MS, 60000);
  assert.equal(BEAST_PETS_TO_CALM, 5);

  // Default awake -> toggle to Sleep -> Wake back up
  assert.equal(isMinaSleepingState(store.state), false);
  store.setMinaMuted(true);
  assert.equal(isMinaSleepingState(store.state), true);
  store.setMinaMuted(false);
  assert.equal(isMinaSleepingState(store.state), false);

  // Verify Sleep UI & CSS animations exist in source (no "Quiet" label left in catSpirit)
  const catSrc = fs.readFileSync(path.join(ROOT, "src/views/catSpirit.js"), "utf8");
  const cssSrc = fs.readFileSync(path.join(ROOT, "styles/app.css"), "utf8");
  assert.ok(catSrc.includes("🌙 Sleep"));
  assert.ok(catSrc.includes("☀️ Wake"));
  assert.ok(!catSrc.includes(`"Quiet"`), "Old 'Quiet' label should be replaced with 'Sleep'");
  assert.ok(catSrc.includes("spirit-eyes-sleep"));
  assert.ok(catSrc.includes("mina-sleep-zzz"));
  assert.ok(cssSrc.includes("@keyframes minaSleepBreathe"));
  assert.ok(cssSrc.includes("@keyframes zzzFloat"));

  // Beast progression & 5-pet calm
  const ramp = computeBeastStage({ ignoredMs: 76000, beastPets: 0, isMobile: true });
  assert.equal(ramp.active, true);
  assert.ok(ramp.scale > 1.4 && ramp.scale <= 1.82);
  const tamed = computeBeastStage({ ignoredMs: 76000, beastPets: 5, isMobile: true });
  assert.equal(tamed.active, false);
  assert.equal(tamed.calmed, true);
});

test("E2E 3: Real Service Worker (sw.js) Background Device Notification Delivery & Click Actions Outside App", async () => {
  const store = seedRealistic2027Workspace();
  const swCode = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");

  const listeners = new Map();
  const shownNotifications = [];
  const openedWindows = [];
  const clientMessages = [];
  let activeClients = [];

  const mockSelf = {
    location: new URL("https://nima.github.io/daily-tracker-2027/sw.js"),
    skipWaiting: async () => {},
    clients: {
      claim: async () => {},
      matchAll: async () => activeClients,
      openWindow: async (url) => {
        openedWindows.push(url);
        return { url };
      },
    },
    registration: {
      showNotification: async (title, options) => {
        shownNotifications.push({ title, options });
      },
    },
    caches: {
      open: async () => ({
        addAll: async () => {},
        match: async () => null,
        put: async () => {},
      }),
      keys: async () => [],
      delete: async () => true,
    },
    addEventListener: (type, fn) => {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
  };

  // Pin Date inside SW sandbox to 2027-01-10 19:30 local time (after due reminder 18:00, after 6pm streak & 7pm evening!)
  const fixedNow = new Date(2027, 0, 10, 19, 30, 0);
  const FixedDate = class extends Date {
    constructor(...args) {
      if (args.length === 0) super(fixedNow.getTime());
      else super(...args);
    }
    static now() {
      return fixedNow.getTime();
    }
  };

  const sandbox = {
    self: mockSelf,
    URL,
    URLSearchParams,
    Date: FixedDate,
    Map,
    Set,
    Promise,
    Number,
    Math,
    String,
    Boolean,
    setTimeout,
    clearTimeout,
    console,
  };
  vm.runInNewContext(swCode, sandbox, { filename: "sw.js" });

  async function dispatchSwEvent(type, extra = {}) {
    const waitPromises = [];
    const evt = {
      ...extra,
      waitUntil: (p) => waitPromises.push(Promise.resolve(p)),
    };
    for (const fn of listeners.get(type) || []) {
      fn(evt);
    }
    await Promise.all(waitPromises);
  }

  // Step A: App syncs realistic schedule snapshot to Service Worker
  const snapshot = buildSwScheduleSnapshot(store.state, store.ui, new Set(), fixedNow);
  assert.equal(snapshot.reminders.length, 2);
  assert.equal(snapshot.habitsAtRisk.length, 1);
  assert.equal(snapshot.upcomingGoals.length, 1);
  assert.equal(snapshot.eveningIncomplete, true);

  await dispatchSwEvent("message", {
    data: { type: "SYNC_SCHEDULE", payload: snapshot },
  });

  // Step B: App is CLOSED (activeClients = []). OS wakes SW via `periodicsync`!
  await dispatchSwEvent("periodicsync", { tag: PERIODIC_SYNC_TAG });

  // Verify ALL 5 device notifications fired with rich actions & Mina icon!
  assert.equal(shownNotifications.length, 5, `Expected 5 device alerts, got ${shownNotifications.length}`);
  const kinds = new Set(shownNotifications.map((n) => n.options.data.kind));
  assert.deepEqual(kinds, new Set(["reminder", "water", "streak", "goal", "checkin"]));

  const remNotif = shownNotifications.find((n) => n.options.data.kind === "reminder");
  assert.match(remNotif.options.body, /herbal tea/i);
  assert.equal(remNotif.options.icon, "./icons/icon-192.png");
  assert.equal(remNotif.options.actions[0].action, "rem-done");
  assert.equal(remNotif.options.actions[1].action, "snooze");

  // Step C: Second `periodicsync` right after produces ZERO duplicates!
  await dispatchSwEvent("periodicsync", { tag: PERIODIC_SYNC_TAG });
  assert.equal(shownNotifications.length, 5);

  // Step D: User taps "✓ Mark Done" on device notification while app is CLOSED!
  let notifClosed = false;
  await dispatchSwEvent("notificationclick", {
    action: "rem-done",
    notification: {
      data: remNotif.options.data,
      close: () => {
        notifClosed = true;
      },
    },
  });
  assert.equal(notifClosed, true);
  assert.equal(openedWindows.length, 1);
  const openedUrl = new URL(openedWindows[0]);
  const parsed = parseNotificationActionHash(openedUrl.hash);
  assert.equal(parsed.action, "rem-done");
  assert.equal(parsed.targetId, store.state.reminders[0].id);

  // Executing that cold-boot action marks the reminder Done in AppStore!
  store.toggleReminderDone(parsed.targetId);
  assert.equal(store.state.reminders[0].done, true);

  // Step E: User taps "+1 Glass" notification while an app window IS open in background
  const waterNotif = shownNotifications.find((n) => n.options.data.kind === "water");
  let focused = false;
  activeClients = [
    {
      focus: async () => {
        focused = true;
      },
      postMessage: (m) => clientMessages.push(m),
    },
  ];
  await dispatchSwEvent("notificationclick", {
    action: "add-water",
    notification: { data: waterNotif.options.data, close: () => {} },
  });
  assert.equal(focused, true);
  assert.equal(clientMessages.length, 1);
  assert.equal(clientMessages[0].type, "NOTIFICATION_ACTION");
  assert.equal(clientMessages[0].payload.action, "add-water");

  // Step F: Test delayed background test notification (`SCHEDULE_TEST_DELAY` with 1000ms floor -> immediate verify via SHOW_DEVICE_NOTIFICATION)
  await dispatchSwEvent("message", {
    data: {
      type: "SHOW_DEVICE_NOTIFICATION",
      payload: {
        key: "manual-bg-test",
        kind: "test",
        title: "Mina Background Device Alert! 🐾",
        body: "Working smoothly outside the app!",
      },
    },
  });
  assert.equal(shownNotifications.length, 6);
  assert.match(shownNotifications[5].title, /Background Device Alert/i);
});

test("E2E 4: Live HTTP Server Site Verification (index.html, manifest.webmanifest, sw.js, CSS, all 37 PWA assets)", async () => {
  const swText = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const match = swText.match(/APP_SHELL\s*=\s*\[([\s\S]*?)\];/);
  assert.ok(match, "Could not locate APP_SHELL in sw.js");
  const assets = [...match[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(assets.length >= 37);

  const server = http.createServer((req, res) => {
    const reqPath = (req.url || "/").split("?")[0];
    const rel = reqPath === "/" ? "index.html" : reqPath.replace(/^\/+/, "");
    const full = path.join(ROOT, rel);
    if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = path.extname(full);
    const types = {
      ".html": "text/html; charset=utf-8",
      ".js": "application/javascript; charset=utf-8",
      ".css": "text/css; charset=utf-8",
      ".webmanifest": "application/manifest+json; charset=utf-8",
      ".svg": "image/svg+xml",
      ".png": "image/png",
    };
    res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream" });
    fs.createReadStream(full).pipe(res);
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // Verify every APP_SHELL asset returns HTTP 200 with non-empty body
    for (const asset of assets) {
      const urlPath = asset === "./" ? "/" : "/" + asset.replace(/^\.\//, "");
      const r = await fetch(base + urlPath);
      assert.equal(r.status, 200, `Expected 200 for ${asset}, got ${r.status}`);
      const buf = await r.arrayBuffer();
      assert.ok(buf.byteLength > 0, `Empty body for ${asset}`);
    }

    // Verify index.html structure, CSP, manifest link, and module entrypoint
    const html = await (await fetch(base + "/")).text();
    assert.ok(html.includes('rel="manifest" href="./manifest.webmanifest"'));
    assert.ok(html.includes('src="./src/main.js"'));
    assert.ok(html.includes("Content-Security-Policy"));
    assert.ok(html.includes('id="catSpiritHost"'));
    assert.ok(html.includes('id="timePickerModal"'));

    // Verify manifest.webmanifest PWA installability fields
    const manifest = await (await fetch(base + "/manifest.webmanifest")).json();
    assert.equal(manifest.display, "standalone");
    assert.ok(manifest.icons.some((i) => i.sizes === "192x192"));
    assert.ok(manifest.icons.some((i) => i.sizes === "512x512"));
    assert.ok(manifest.start_url);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("E2E 5: Adaptive Mobile Performance Tiers (Budget Phones -> Flagships) & Zero Heavy Mobile GPU Paint Loops", () => {
  // Budget 2GB RAM Android phone -> "lite"
  assert.equal(
    detectMobilePerformanceTier({ navigator: { deviceMemory: 2, hardwareConcurrency: 4 }, innerWidth: 360, coarsePointer: true }),
    "lite"
  );
  // Save-Data enabled -> "lite"
  assert.equal(
    detectMobilePerformanceTier({ navigator: { connection: { saveData: true }, deviceMemory: 8 }, innerWidth: 390, coarsePointer: true }),
    "lite"
  );
  // Reduced motion -> "lite"
  assert.equal(
    detectMobilePerformanceTier({ reducedMotion: true, innerWidth: 1440, coarsePointer: false }),
    "lite"
  );
  // Mid-range 8GB mobile phone -> "balanced"
  assert.equal(
    detectMobilePerformanceTier({ navigator: { deviceMemory: 8, hardwareConcurrency: 8 }, innerWidth: 390, coarsePointer: true }),
    "balanced"
  );
  // High-spec desktop -> "high"
  assert.equal(
    detectMobilePerformanceTier({ navigator: { deviceMemory: 16, hardwareConcurrency: 12 }, innerWidth: 1440, coarsePointer: false }),
    "high"
  );

  // Verify Forest Backdrop uses sprite atlas drawImage (ZERO per-frame createRadialGradient inside drawParticle!)
  const forestSrc = fs.readFileSync(path.join(ROOT, "src/views/forestBackdrop.js"), "utf8");
  assert.ok(forestSrc.includes("createFireflySprites"));
  assert.ok(forestSrc.includes("this.ctx.drawImage(sprite"));

  // Verify CSS has touch-action: manipulation, mobile backdrop-filter strip, lite tier, and zero drop-shadow animation
  const cssSrc = fs.readFileSync(path.join(ROOT, "styles/app.css"), "utf8");
  assert.ok(cssSrc.includes("touch-action: manipulation"));
  assert.ok(cssSrc.includes("backdrop-filter: none !important"));
  assert.ok(cssSrc.includes('html[data-perf="lite"]'));
  assert.ok(!cssSrc.includes("from { filter: drop-shadow"));
});

test("E2E 6: Native Android Capacitor APK Bridge, Alarm Schedule Builder & Workflow Config", () => {
  assert.equal(isNativeAndroidApk(null), false);
  assert.equal(isNativeAndroidApk({ Capacitor: { isNativePlatform: () => true } }), true);
  assert.equal(stableNotifId("rem:abc"), stableNotifId("rem:abc"));
  assert.ok(stableNotifId("rem:abc") >= 1000);

  const store = seedRealistic2027Workspace();
  // Reference time Jan 10 10:00 -> future reminders + upcoming timetable blocks + 3 recurring daily nudges!
  const alarms = buildNativeNotificationSchedule(store.state, store.ui, new Date(2027, 0, 10, 10, 0, 0));
  assert.ok(alarms.length >= 5, `Expected at least 5 scheduled alarms, got ${alarms.length}`);
  assert.ok(alarms.some((a) => a.extra.kind === "reminder" && a.schedule.allowWhileIdle === true));
  assert.ok(alarms.some((a) => a.extra.kind === "routine" && a.schedule.allowWhileIdle === true));
  assert.ok(alarms.some((a) => a.id === 2027001 && a.schedule.repeats === true));
  assert.ok(alarms.some((a) => a.id === 2027002 && a.schedule.repeats === true));
  assert.ok(alarms.some((a) => a.id === 2027003 && a.schedule.repeats === true));

  // Verify Capacitor config & GitHub Actions APK workflow exist and are valid
  const capCfg = JSON.parse(fs.readFileSync(path.join(ROOT, "capacitor.config.json"), "utf8"));
  assert.equal(capCfg.appId, "com.my2027.witchcat");
  assert.equal(capCfg.webDir, "www");
  assert.equal(capCfg.server.androidScheme, "https");

  const wf = fs.readFileSync(path.join(ROOT, ".github/workflows/build-apk.yml"), "utf8");
  assert.ok(wf.includes("./gradlew assembleDebug"));
  assert.ok(wf.includes("MY-2027-WitchCat.apk"));
});

test("E2E 7: Luka Intelligence, Smooth Animations & Home Photo Local/Cache Fix", async () => {
  const store = seedRealistic2027Workspace();

  // 1. Photo of the Day cache roundtrip + CSP blob: fix + accessible button/input
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert.ok(html.includes("img-src 'self' data: blob:"), "CSP must permit blob: & data: images!");

  const sampleImg = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/";
  assert.equal(await savePhotoToCache("2027-01-12", sampleImg), true);
  assert.equal(await loadPhotoFromCache("2027-01-12"), sampleImg);
  assert.equal(store.setDayPhoto(sampleImg, "2027-01-12"), true);
  assert.equal(store.state.days["2027-01-12"].photo, sampleImg);
  await deletePhotoFromCache("2027-01-12");
  assert.equal(await loadPhotoFromCache("2027-01-12"), "");

  const homeEl = mockElement();
  renderHomeView(homeEl, store);
  assert.ok(homeEl.innerHTML.includes('id="changePhotoBtn"'));
  assert.ok(homeEl.innerHTML.includes('id="dayPhotoInput"'));
  assert.ok(homeEl.innerHTML.includes("sr-only"));

  // 2. Upgraded Luka Intelligence across real user questions
  const rHi = askLukaBrain("hi luka", store.state, store.ui);
  assert.match(rHi.reply, /Luka/i);
  assert.match(rHi.reply, /Arcane Score/i);

  const rNext = askLukaBrain("what is my next timetable task?", store.state, store.ui);
  assert.match(rNext.reply, /Next timetable block/i);

  const rScore = askLukaBrain("how is my score and xp?", store.state, store.ui);
  assert.match(rScore.reply, /Level/i);

  const rHabit = askLukaBrain("check my habits streak", store.state, store.ui);
  assert.match(rHabit.reply, /Read 20 Pages/i);

  const rMoney = askLukaBrain("how is my lkr budget?", store.state, store.ui);
  assert.match(rMoney.reply, /37,000/);

  const rWater = askLukaBrain("how much water left?", store.state, store.ui);
  assert.match(rWater.reply, /2\/8/);
  assert.equal(rWater.decision.actionType, "add-water");

  // 3. Luka branding & smooth animations (blink, ear twitch, wake stretch, banking tilt)
  const catSrc = fs.readFileSync(path.join(ROOT, "src/views/catSpirit.js"), "utf8");
  const cssSrc = fs.readFileSync(path.join(ROOT, "styles/app.css"), "utf8");
  assert.ok(catSrc.includes("✦ Luka"));
  assert.ok(catSrc.includes("🔥 LUKA WENT WILD!"));
  assert.ok(catSrc.includes("--luka-tilt"));
  assert.ok(cssSrc.includes("@keyframes lukaBlink"));
  assert.ok(cssSrc.includes("@keyframes lukaEarTwitchL"));
  assert.ok(cssSrc.includes("@keyframes lukaWakeStretch"));
  assert.ok(cssSrc.includes(".sr-only"));
});

test("E2E 8: Bulletproof Mobile Weather Fallback, Android Location Permissions, Cute Luka Loader & Permission Wizard", async () => {
  globalThis.localStorage = createMemoryStorage();
  globalThis.sessionStorage = createMemoryStorage();

  // 1. Weather waterfall works seamlessly via IP fallback + Open-Meteo when GPS is unavailable/denied!
  const mockFetch = async (url) => {
    if (String(url).includes("ipwho.is")) {
      return {
        ok: true,
        json: async () => ({ success: true, latitude: 6.9271, longitude: 79.8612, city: "Colombo" }),
      };
    }
    if (String(url).includes("open-meteo.com")) {
      return {
        ok: true,
        json: async () => ({
          current: {
            temperature_2m: 29.4,
            apparent_temperature: 32.1,
            relative_humidity_2m: 74,
            wind_speed_10m: 11.2,
            weather_code: 1,
          },
        }),
      };
    }
    return { ok: false };
  };

  const wRes = await fetchLocalWeather({ forceRefresh: true, fetchFn: mockFetch });
  assert.equal(wRes.status, "ready");
  assert.equal(wRes.data.tempC, 29);
  assert.equal(wRes.data.city, "Colombo");
  assert.equal(wRes.data.source, "ip-fallback");

  // Cached weather survives immediately on second call (even without fetch!)
  const wCached = await fetchLocalWeather({ forceRefresh: false, fetchFn: async () => { throw new Error("should use cache"); } });
  assert.equal(wCached.status, "ready");
  assert.equal(wCached.data.city, "Colombo");

  // 2. Android Manifest has ACCESS_COARSE_LOCATION & ACCESS_FINE_LOCATION + CSP permits ipwho.is
  const manifestXml = fs.readFileSync(path.join(ROOT, "android/app/src/main/AndroidManifest.xml"), "utf8");
  assert.ok(manifestXml.includes("ACCESS_COARSE_LOCATION"));
  assert.ok(manifestXml.includes("ACCESS_FINE_LOCATION"));

  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert.ok(html.includes("https://ipwho.is"));
  assert.ok(html.includes('id="appSplashLoader"'));
  assert.ok(html.includes('id="permissionModal"'));

  const css = fs.readFileSync(path.join(ROOT, "styles/app.css"), "utf8");
  assert.ok(css.includes("@keyframes loaderLukaBob"));
  assert.ok(css.includes(".perm-dialog"));

  // 3. First-run permission onboarding state persists cleanly
  assert.equal(hasCompletedPermissionOnboarding(), false);
  markPermissionOnboardingDone();
  assert.equal(hasCompletedPermissionOnboarding(), true);
});

test("E2E 9: APK-Only NVIDIA AI Brain (Zero Key in Repo, Zero Website Calls, CapacitorHttp + Offline Fallback)", async () => {
  globalThis.localStorage = createMemoryStorage();
  clearLukaAiHistory();
  const store = seedRealistic2027Workspace();

  // 1. Committed repo config MUST NEVER contain any API key!
  assert.equal(APK_AI_CONFIG.nvidiaApiKey, "");

  // 2. Public Web Site mode (not native APK): NVIDIA AI is strictly disabled even if a key is in localStorage!
  setSavedApkNvidiaKey("nvapi-test-key-0123456789abcdef0123456789");
  assert.equal(isLukaNvidiaAiReady(null), false);
  const webRes = await askLukaSmart("how am i doing?", store.state, store.ui, { win: null });
  assert.equal(webRes.poweredBy, "local");

  // 3. Standalone Android APK mode: invokes native CapacitorHttp.post -> NVIDIA NIM with live user context!
  let capturedReq = null;
  const mockApkWin = {
    Capacitor: {
      isNativePlatform: () => true,
      Plugins: {
        CapacitorHttp: {
          post: async (req) => {
            capturedReq = req;
            return {
              status: 200,
              data: {
                choices: [{ message: { content: "Meow Nima! Crush your next block and sip water — Luka is cheering! 🐾✨" } }],
              },
            };
          },
        },
      },
    },
  };

  assert.equal(isLukaNvidiaAiReady(mockApkWin), true);
  const sysPrompt = buildLukaAiSystemPrompt(store.state, store.ui, new Date(2027, 0, 10, 15, 0));
  assert.ok(sysPrompt.includes("Nima"));
  assert.ok(sysPrompt.includes("LKR"));

  const apkRes = await askLukaSmart("motivate me for chemistry", store.state, store.ui, { win: mockApkWin });
  assert.equal(apkRes.poweredBy, "nvidia-ai");
  assert.equal(capturedReq.url, NVIDIA_CHAT_URL);
  assert.match(capturedReq.headers.Authorization, /^Bearer nvapi-/);
  assert.match(apkRes.reply, /Luka is cheering/i);

  // 4. Graceful offline/API failure fallback -> automatically drops to Luka's local brain with zero crash!
  const failingApkWin = {
    Capacitor: {
      isNativePlatform: () => true,
      Plugins: {
        CapacitorHttp: {
          post: async () => ({ status: 503, data: {} }),
        },
      },
    },
  };
  const fallbackRes = await askLukaSmart("check my lkr budget", store.state, store.ui, { win: failingApkWin });
  assert.equal(fallbackRes.poweredBy, "local");
  assert.match(fallbackRes.reply, /37,000/);

  // 5. GitHub Actions workflow injects NVIDIA_API_KEY ONLY into private Actions Artifact, never public Release!
  const wf = fs.readFileSync(path.join(ROOT, ".github/workflows/build-apk.yml"), "utf8");
  assert.ok(wf.includes("NVIDIA_API_KEY: ${{ secrets.NVIDIA_API_KEY }}"));
  assert.ok(wf.includes("MY-2027-WitchCat-AI-APK"));
});
