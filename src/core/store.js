/**
 * Central Reactive Store for MY 2027.
 * Reliability & UX enhancements:
 * - Instant localStorage persistence + cross-tab storage synchronization
 * - 1-click Undo stack for destructive deletions
 * - Pre-import safety snapshot rollback
 * - Automatic empty-day pruning (prevents storage bloat & phantom dots)
 * - Silent commit mode for smooth autosave & live sliders without cursor/focus jumps
 * - Non-blocking accessible confirmation modal state (replaces window.confirm)
 */

import {
  getEffectiveRoutine,
  getUnfinishedCarryoverTasks,
  toggleHabitDate,
} from "../domain/algorithms.js";
import {
  createDefaultState,
  createEmptyDay,
  isDayEmpty,
  MAX_BACKUP_BYTES,
  validateBackupPayload,
} from "../domain/schema.js";
import { instantiateTemplate } from "../domain/templates.js";
import { isValidDateKey, todayKey } from "../utils/date.js";
import { clamp, safeNumber, trimString, uid } from "../utils/format.js";
import { deletePhotoFromCache, savePhotoToCache } from "../utils/image.js";
import { FirebaseSyncService, mergeWorkspaces } from "../services/firebaseSync.js";
import {
  clearLocalWorkspace,
  hasPreImportSnapshot,
  loadLocalWorkspace,
  popPreImportSnapshot,
  saveLocalWorkspace,
  savePreImportSnapshot,
  subscribeCrossTabStorage,
} from "../services/storage.js";
import { fetchLocalWeather, getInitialWeatherState } from "../services/weather.js";

export const PAGES = [
  { id: "Home", label: "Home", group: "PLAN", primary: true },
  { id: "Calendar", label: "Calendar", group: "PLAN", primary: true },
  { id: "Progress", label: "Insights", group: "PLAN", primary: true },
  { id: "Habits", label: "Habits", group: "RITUALS", primary: true },
  { id: "Goals", label: "Goals & Vision", group: "RITUALS", primary: false },
  { id: "Workout", label: "Dream Body", group: "RITUALS", primary: false },
  { id: "Reminders", label: "Reminders", group: "RITUALS", primary: false },
  { id: "Journal", label: "Journal", group: "LIFE", primary: false },
  { id: "Mood", label: "Mood", group: "LIFE", primary: false },
  { id: "Money", label: "Money", group: "LIFE", primary: false },
  { id: "Profile", label: "Settings", group: "YOU", primary: false },
];

export const PAGE_IDS = PAGES.map((p) => p.id);

function cloneState(obj) {
  if (typeof structuredClone === "function") return structuredClone(obj);
  return JSON.parse(JSON.stringify(obj));
}

export class AppStore {
  constructor() {
    this.state = loadLocalWorkspace();
    const now = new Date();
    const today = todayKey(now);

    this.ui = {
      page: "Home",
      navHistory: [],
      moreMenuOpen: false,
      mobileDrawerOpen: false,
      today,
      selectedDate: today,
      calYear: now.getFullYear(),
      calMonth: now.getMonth(),
      progressMonthYear: now.getFullYear(),
      progressMonthIndex: now.getMonth(),
      editingRoutine: false,
      routineDraft: [],
      spiritOpen: false,
      editingQuickTaskId: null,
      editingGoalId: null,
      editingTxId: null,
      editingReminderId: null,
      financeMonthFilter: "all",
      journalSearch: "",
      moodMonthFilter: today.slice(0, 7),
      weather: getInitialWeatherState(),
      syncStatus: "local",
      syncMessage: "Local storage mode",
      lastSyncedAt: 0,
      cloudDiagnostic: null,
      cloudUser: null,
      dueAlerts: [],
      liveNotices: [],
      confirmModal: null,
      hasPreImportBackup: hasPreImportSnapshot(),
    };

    this.undoEntry = null;
    this.listeners = new Set();
    this.toastListeners = new Set();
    this.sync = new FirebaseSyncService();

    this.sync.bindCallbacks({
      getLocalState: () => this.state,
      onStatusChange: (status, message, syncedAt) => {
        this.ui.syncStatus = status;
        this.ui.syncMessage = message;
        if (syncedAt) this.ui.lastSyncedAt = syncedAt;
        this.emit();
      },
      onUserChange: (cloudUser) => {
        this.ui.cloudUser = cloudUser;
        this.emit();
      },
      onCloudStateLoaded: (cloudState, cloudHasData, meta = {}) => {
        if (meta.syncedAt) this.ui.lastSyncedAt = meta.syncedAt;
        const localHasData = this.hasAnyLocalData();

        if (meta.isInitialPull) {
          // Non-destructive merge on initial login so offline local work is NEVER wiped!
          const { state: merged, needsPush } = mergeWorkspaces(this.state, cloudState);
          this.state = merged;
          saveLocalWorkspace(this.state);
          this.notifyToast(
            cloudHasData && localHasData
              ? "Merged local & cloud data safely ✓"
              : cloudHasData
                ? "Synced latest data from cloud ✓"
                : "Uploaded local data to cloud ✓"
          );
          this.emit();
          if (needsPush) {
            this.sync.pushNow(this.state);
          }
          return;
        }

        // Subsequent live realtime `onSnapshot` update from another device
        if (cloudHasData && cloudState.updatedAt > (this.state.updatedAt || 0)) {
          this.state = cloudState;
          saveLocalWorkspace(this.state);
          this.notifyToast("Live cloud update synced ✓");
          this.emit();
        }
      },
    });

    // Cross-tab synchronization
    this.unsubCrossTab = subscribeCrossTabStorage((externalState) => {
      if (externalState.updatedAt > this.state.updatedAt) {
        this.state = externalState;
        this.notifyToast("Updated from another tab");
        this.emit();
      }
    });
  }

  hasAnyLocalData() {
    const s = this.state;
    return (
      Boolean(s.profile?.name) ||
      s.routine.length > 0 ||
      Object.keys(s.days).length > 0 ||
      s.habits.length > 0 ||
      s.goals.length > 0 ||
      s.transactions.length > 0 ||
      s.reminders.length > 0
    );
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  onToast(fn) {
    this.toastListeners.add(fn);
    return () => this.toastListeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) fn(this.state, this.ui);
  }

  notifyToast(message, options = {}) {
    const opts = typeof options === "string" ? { tone: options } : options;
    for (const fn of this.toastListeners) fn(message, opts);
  }

  saveUndoSnapshot(label) {
    this.undoEntry = {
      label,
      snapshot: cloneState(this.state),
    };
  }

  undoLastAction() {
    if (!this.undoEntry) return false;
    const { label, snapshot } = this.undoEntry;
    this.undoEntry = null;
    this.state = snapshot;
    this.commit(`Undone: ${label} ↩`);
    return true;
  }

  /**
   * Commits state to localStorage + cloud sync + UI re-render.
   * Pass `{ silent: true }` to persist without full DOM re-render (e.g., autosave while typing).
   */
  commit(toastMsg = "", { silent = false, undoable = false, tone = "info" } = {}) {
    this.state.updatedAt = Date.now();
    const res = saveLocalWorkspace(this.state);
    if (!res.ok) {
      this.notifyToast(`Local save warning: ${res.error}`, { tone: "error" });
    } else if (toastMsg) {
      this.notifyToast(toastMsg, {
        tone,
        actionLabel: undoable && this.undoEntry ? "Undo" : "",
        onAction: undoable ? () => this.undoLastAction() : null,
      });
    }
    this.sync.schedulePush(this.state);
    if (!silent) {
      this.emit();
    }
  }

  ensureDay(dateKey) {
    const k = isValidDateKey(dateKey) ? dateKey : this.ui.selectedDate;
    if (!this.state.days[k]) {
      this.state.days[k] = createEmptyDay();
    }
    return this.state.days[k];
  }

  pruneDayIfEmpty(dateKey) {
    const day = this.state.days[dateKey];
    if (day && isDayEmpty(day)) {
      delete this.state.days[dateKey];
    }
  }

  /* ------------------------- Confirmation Modal --------------------------- */

  requestConfirm({ title, message, confirmLabel = "Confirm", danger = false, onConfirm }) {
    this.ui.confirmModal = { title, message, confirmLabel, danger, onConfirm };
    this.emit();
  }

  resolveConfirm(confirmed) {
    const modal = this.ui.confirmModal;
    this.ui.confirmModal = null;
    if (confirmed && modal && typeof modal.onConfirm === "function") {
      modal.onConfirm();
    } else {
      this.emit();
    }
  }

  /* ------------------------------ Navigation ------------------------------ */

  navigate(pageId) {
    if (!PAGE_IDS.includes(pageId)) return;
    if (pageId !== this.ui.page) {
      this.ui.navHistory.push(this.ui.page);
      if (this.ui.navHistory.length > 30) this.ui.navHistory.shift();
      this.ui.page = pageId;
    }
    this.ui.moreMenuOpen = false;
    this.ui.mobileDrawerOpen = false;
    this.ui.editingRoutine = false;
    this.ui.editingQuickTaskId = null;
    this.ui.editingGoalId = null;
    this.ui.editingTxId = null;
    this.ui.editingReminderId = null;
    this.emit();
  }

  goBack() {
    if (this.ui.confirmModal) {
      this.resolveConfirm(false);
      return;
    }
    if (this.ui.mobileDrawerOpen) {
      this.ui.mobileDrawerOpen = false;
      this.emit();
      return;
    }
    if (this.ui.moreMenuOpen) {
      this.ui.moreMenuOpen = false;
      this.emit();
      return;
    }
    const prev = this.ui.navHistory.pop();
    this.ui.page = prev || "Home";
    this.ui.editingRoutine = false;
    this.emit();
  }

  toggleMoreMenu(force = null) {
    this.ui.moreMenuOpen = force === null ? !this.ui.moreMenuOpen : Boolean(force);
    if (this.ui.moreMenuOpen) this.ui.mobileDrawerOpen = false;
    this.emit();
  }

  toggleMobileDrawer(force = null) {
    this.ui.mobileDrawerOpen = force === null ? !this.ui.mobileDrawerOpen : Boolean(force);
    if (this.ui.mobileDrawerOpen) this.ui.moreMenuOpen = false;
    this.emit();
  }

  selectDate(dateKey) {
    if (!isValidDateKey(dateKey)) return;
    this.ui.selectedDate = dateKey;
    const [y, m] = dateKey.split("-").map(Number);
    this.ui.calYear = y;
    this.ui.calMonth = m - 1;
    this.ui.moodMonthFilter = dateKey.slice(0, 7);
    this.emit();
  }

  jumpToToday() {
    this.ui.today = todayKey();
    this.selectDate(this.ui.today);
  }

  handleMidnightRollover() {
    const prevToday = this.ui.today;
    const nextToday = todayKey();
    this.ui.today = nextToday;
    if (this.ui.selectedDate === prevToday) {
      this.ui.selectedDate = nextToday;
    }
    this.emit();
  }

  shiftCalendarMonth(delta) {
    let m = this.ui.calMonth + delta;
    let y = this.ui.calYear;
    while (m < 0) {
      m += 12;
      y -= 1;
    }
    while (m > 11) {
      m -= 12;
      y += 1;
    }
    this.ui.calYear = y;
    this.ui.calMonth = m;
    this.emit();
  }

  shiftProgressMonth(delta) {
    let m = this.ui.progressMonthIndex + delta;
    let y = this.ui.progressMonthYear;
    while (m < 0) {
      m += 12;
      y -= 1;
    }
    while (m > 11) {
      m -= 12;
      y += 1;
    }
    this.ui.progressMonthYear = y;
    this.ui.progressMonthIndex = m;
    this.emit();
  }

  /* ------------------------------- Weather -------------------------------- */

  async loadWeather(forceRefresh = false, { silent = false } = {}) {
    this.ui.weather = { ...this.ui.weather, status: "loading", error: "" };
    this.emit();
    const res = await fetchLocalWeather({ forceRefresh });
    this.ui.weather = res;
    if (!silent) {
      if (res.status === "error" && res.error) {
        this.notifyToast(res.error, { tone: "error" });
      } else if (res.status === "ready" && forceRefresh) {
        this.notifyToast(`Weather updated (${res.data.tempC}°C) ✓`);
      }
    }
    this.emit();
    return res;
  }

  /* ------------------------- Timetable & Checklist ------------------------ */

  startEditingRoutine() {
    this.ui.editingRoutine = true;
    this.ui.routineDraft = this.state.routine.length
      ? this.state.routine.map((r) => ({ ...r }))
      : [{ id: uid("rt"), time: "", task: "" }];
    this.emit();
  }

  openTimetableBuilder() {
    if (this.ui.page !== "Home") {
      this.navigate("Home");
    }
    if (!this.ui.editingRoutine) {
      this.startEditingRoutine();
    } else {
      this.emit();
    }
  }

  cancelEditingRoutine() {
    this.ui.editingRoutine = false;
    this.ui.routineDraft = [];
    this.emit();
  }

  updateRoutineDraftRow(index, field, value) {
    if (!this.ui.routineDraft[index]) return;
    this.ui.routineDraft[index][field] = value;
  }

  addRoutineDraftRow() {
    this.ui.routineDraft.push({ id: uid("rt"), time: "", task: "" });
    this.emit();
  }

  removeRoutineDraftRow(index) {
    this.ui.routineDraft.splice(index, 1);
    if (this.ui.routineDraft.length === 0) {
      this.ui.routineDraft.push({ id: uid("rt"), time: "", task: "" });
    }
    this.emit();
  }

  moveRoutineDraftRow(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= this.ui.routineDraft.length) return;
    const arr = this.ui.routineDraft;
    [arr[index], arr[target]] = [arr[target], arr[index]];
    this.emit();
  }

  applyRoutineTemplate(templateKey) {
    this.ui.routineDraft = instantiateTemplate(templateKey);
    if (this.ui.routineDraft.length === 0) {
      this.ui.routineDraft = [{ id: uid("rt"), time: "", task: "" }];
    }
    this.notifyToast("Template loaded — edit and tap Save timetable");
    this.emit();
  }

  saveRoutineDraft() {
    const cleaned = this.ui.routineDraft
      .map((r) => ({
        id: r.id || uid("rt"),
        time: trimString(r.time || "", 60),
        task: trimString(r.task || "", 200),
      }))
      .filter((r) => r.task.length > 0);

    this.state.routine = cleaned;

    // Preserve completed routine IDs still present & NEVER touch quickTasks!
    const validIds = new Set(cleaned.map((r) => r.id));
    const today = this.state.days[this.ui.today];
    if (today) {
      today.routineDoneIds = today.routineDoneIds.filter((id) => validIds.has(id));
      today.routineSnapshot = cleaned.length ? cleaned.map((r) => ({ ...r })) : null;
      this.pruneDayIfEmpty(this.ui.today);
    }

    this.ui.editingRoutine = false;
    this.ui.routineDraft = [];
    this.commit("Timetable saved ✓");
  }

  toggleRoutineTask(routineId, dateKey = this.ui.selectedDate) {
    const day = this.ensureDay(dateKey);
    const effective = getEffectiveRoutine(this.state, dateKey, this.ui.today);
    if (!day.routineSnapshot && effective.length) {
      day.routineSnapshot = effective.map((r) => ({ ...r }));
    }
    const set = new Set(day.routineDoneIds);
    if (set.has(routineId)) set.delete(routineId);
    else set.add(routineId);
    day.routineDoneIds = [...set];
    this.pruneDayIfEmpty(dateKey);
    this.commit();
  }

  addQuickTask(text, dateKey = this.ui.selectedDate) {
    const clean = trimString(text, 200);
    if (!clean) return false;
    const day = this.ensureDay(dateKey);
    day.quickTasks.push({ id: uid("qt"), text: clean, done: false });
    this.commit("Quick task added ✓");
    return true;
  }

  toggleQuickTask(taskId, dateKey = this.ui.selectedDate) {
    const day = this.ensureDay(dateKey);
    const item = day.quickTasks.find((t) => t.id === taskId);
    if (!item) return;
    item.done = !item.done;
    this.commit();
  }

  setEditingQuickTask(taskId) {
    this.ui.editingQuickTaskId = taskId;
    this.emit();
  }

  editQuickTask(taskId, newText, dateKey = this.ui.selectedDate) {
    const clean = trimString(newText, 200);
    if (!clean) return false;
    const day = this.ensureDay(dateKey);
    const item = day.quickTasks.find((t) => t.id === taskId);
    if (!item) return false;
    item.text = clean;
    this.ui.editingQuickTaskId = null;
    this.commit("Task updated ✓");
    return true;
  }

  deleteQuickTask(taskId, dateKey = this.ui.selectedDate) {
    const day = this.state.days[dateKey];
    if (!day) return;
    const exists = day.quickTasks.some((t) => t.id === taskId);
    if (!exists) return;
    this.saveUndoSnapshot("quick task removal");
    day.quickTasks = day.quickTasks.filter((t) => t.id !== taskId);
    if (this.ui.editingQuickTaskId === taskId) this.ui.editingQuickTaskId = null;
    this.pruneDayIfEmpty(dateKey);
    this.commit("Task removed", { undoable: true });
  }

  resetDayProgress(dateKey = this.ui.selectedDate) {
    const day = this.state.days[dateKey];
    if (!day) return;
    this.saveUndoSnapshot(`reset checklist (${dateKey})`);
    day.routineDoneIds = [];
    day.quickTasks = day.quickTasks.map((qt) => ({ ...qt, done: false }));
    this.pruneDayIfEmpty(dateKey);
    this.commit(`Reset checklist for ${dateKey}`, { undoable: true });
  }

  /* ----------------------- Focus, Journal & Mood -------------------------- */

  setDailyFocus(text, dateKey = this.ui.selectedDate) {
    const clean = trimString(text, 200);
    const day = this.ensureDay(dateKey);
    day.focus = clean;
    this.pruneDayIfEmpty(dateKey);
    this.commit(clean ? "Daily focus saved ✓" : "Daily focus cleared");
  }

  setReflection(text, dateKey = this.ui.selectedDate, { silent = false } = {}) {
    const clean = typeof text === "string" ? text.slice(0, 20000) : "";
    const day = this.ensureDay(dateKey);
    if (day.reflection === clean && silent) return;
    day.reflection = clean;
    this.pruneDayIfEmpty(dateKey);
    this.commit(silent ? "" : "Journal entry saved ✓", { silent });
  }

  setJournalSearch(query) {
    this.ui.journalSearch = String(query || "");
    this.emit();
  }

  setMood(moodId, dateKey = this.ui.selectedDate) {
    const day = this.ensureDay(dateKey);
    day.mood = day.mood === moodId ? "" : trimString(moodId, 60);
    const savedMood = day.mood;
    this.pruneDayIfEmpty(dateKey);
    this.commit(savedMood ? "Mood recorded ✓" : "Mood cleared");
  }

  setMoodMonthFilter(monthKey) {
    this.ui.moodMonthFilter = monthKey || "all";
    this.emit();
  }

  /* ------------------ Water, Daily Photo, Carryover & Pose ---------------- */

  setWaterCount(count, dateKey = this.ui.selectedDate) {
    const day = this.ensureDay(dateKey);
    const next = clamp(Math.floor(safeNumber(count, 0)), 0, 24);
    day.water = day.water === next ? Math.max(0, next - 1) : next;
    this.pruneDayIfEmpty(dateKey);
    this.commit();
  }

  setDayPhoto(dataUrl, dateKey = this.ui.selectedDate, { silentToast = false } = {}) {
    if (typeof dataUrl !== "string") return false;
    const clean = dataUrl.trim();
    if (clean && (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(clean) || clean.length > 350000)) {
      return false;
    }
    const day = this.ensureDay(dateKey);
    day.photo = clean;
    if (clean) {
      savePhotoToCache(dateKey, clean);
    } else {
      deletePhotoFromCache(dateKey);
    }
    this.pruneDayIfEmpty(dateKey);
    this.commit(silentToast ? "" : clean ? "Photo of the day saved ✓" : "Photo removed");
    return true;
  }

  setCatPose(pose) {
    const valid = new Set(["perched", "stargazing", "curled"]);
    if (!valid.has(pose)) return;
    this.state.profile.catPose = pose;
    this.commit();
  }

  toggleAmbientMotion(force = null) {
    const next = force === null ? !this.state.profile.ambientMotion : Boolean(force);
    this.state.profile.ambientMotion = next;
    this.commit(next ? "Forest motion resumed ✨" : "Forest motion paused");
  }

  bringCarryoverTasksToToday() {
    const items = getUnfinishedCarryoverTasks(this.state, this.ui.today);
    if (!items.length) return 0;
    this.saveUndoSnapshot("carryover tasks");
    const todayDay = this.ensureDay(this.ui.today);
    for (const item of items) {
      const src = this.state.days[item.fromDate];
      if (!src) continue;
      src.quickTasks = src.quickTasks.filter((qt) => qt.id !== item.id);
      this.pruneDayIfEmpty(item.fromDate);
      todayDay.quickTasks.push({ id: uid("qt"), text: item.text, done: false });
    }
    this.commit(`Brought ${items.length} task${items.length === 1 ? "" : "s"} to today ✓`, {
      undoable: true,
    });
    return items.length;
  }

  /* ------------------------------- Habits --------------------------------- */

  addHabit(name) {
    const clean = trimString(name, 140);
    if (!clean) return false;
    this.state.habits.push({
      id: uid("hb"),
      name: clean,
      completedDates: [],
      createdAt: Date.now(),
    });
    this.commit("Habit added ✓");
    return true;
  }

  toggleHabit(habitId, dateKey = this.ui.today) {
    const habit = this.state.habits.find((h) => h.id === habitId);
    if (!habit || !isValidDateKey(dateKey)) return;
    const wasDone = habit.completedDates.includes(dateKey);
    habit.completedDates = toggleHabitDate(habit.completedDates, dateKey);
    this.commit(wasDone ? "Habit unmarked" : "Habit completed! 🔥");
  }

  deleteHabit(habitId) {
    const exists = this.state.habits.some((h) => h.id === habitId);
    if (!exists) return;
    this.saveUndoSnapshot("habit deletion");
    this.state.habits = this.state.habits.filter((h) => h.id !== habitId);
    this.commit("Habit removed", { undoable: true });
  }

  /* -------------------------------- Goals --------------------------------- */

  addGoal({ title, deadline = "" }) {
    const clean = trimString(title, 200);
    if (!clean) return false;
    this.state.goals.push({
      id: uid("gl"),
      title: clean,
      deadline: isValidDateKey(deadline) ? deadline : "",
      progress: 0,
      completed: false,
      createdAt: Date.now(),
      completedAt: null,
    });
    this.commit("Goal added ✓");
    return true;
  }

  updateGoalProgress(goalId, progress) {
    const goal = this.state.goals.find((g) => g.id === goalId);
    if (!goal) return;
    const pct = clamp(Math.round(safeNumber(progress, 0)), 0, 100);
    const becameDone = !goal.completed && pct >= 100;
    goal.progress = pct;
    goal.completed = pct >= 100;
    goal.completedAt = goal.completed ? goal.completedAt || Date.now() : null;
    this.commit(becameDone ? "Goal completed! 🎉" : "");
  }

  toggleGoalComplete(goalId) {
    const goal = this.state.goals.find((g) => g.id === goalId);
    if (!goal) return;
    goal.completed = !goal.completed;
    goal.progress = goal.completed ? 100 : Math.min(goal.progress, 90);
    goal.completedAt = goal.completed ? Date.now() : null;
    this.commit(goal.completed ? "Goal completed! 🎉" : "Goal reopened");
  }

  updateGoalDetails(goalId, { title, deadline }) {
    const goal = this.state.goals.find((g) => g.id === goalId);
    const clean = trimString(title, 200);
    if (!goal || !clean) return false;
    goal.title = clean;
    goal.deadline = isValidDateKey(deadline) ? deadline : "";
    this.ui.editingGoalId = null;
    this.commit("Goal updated ✓");
    return true;
  }

  setEditingGoal(goalId) {
    this.ui.editingGoalId = goalId;
    this.emit();
  }

  deleteGoal(goalId) {
    const exists = this.state.goals.some((g) => g.id === goalId);
    if (!exists) return;
    this.saveUndoSnapshot("goal deletion");
    this.state.goals = this.state.goals.filter((g) => g.id !== goalId);
    if (this.ui.editingGoalId === goalId) this.ui.editingGoalId = null;
    this.commit("Goal removed", { undoable: true });
  }

  /* -------------------------------- Money --------------------------------- */

  addTransaction({ type, desc, amount, category = "Other", date = this.ui.today }) {
    const cleanDesc = trimString(desc, 200);
    const num = Math.round(safeNumber(amount, 0) * 100) / 100;
    if ((type !== "income" && type !== "expense") || !cleanDesc || num <= 0 || num > 1e12) {
      return false;
    }
    this.state.transactions.push({
      id: uid("tx"),
      type,
      desc: cleanDesc,
      amount: num,
      category: trimString(category, 60) || "Other",
      date: isValidDateKey(date) ? date : this.ui.today,
      createdAt: Date.now(),
    });
    this.commit(type === "income" ? "Income recorded ✓" : "Expense recorded ✓");
    return true;
  }

  updateTransaction(txId, { desc, amount, category, date }) {
    const tx = this.state.transactions.find((t) => t.id === txId);
    const cleanDesc = trimString(desc, 200);
    const num = Math.round(safeNumber(amount, 0) * 100) / 100;
    if (!tx || !cleanDesc || num <= 0 || num > 1e12) return false;
    tx.desc = cleanDesc;
    tx.amount = num;
    tx.category = trimString(category, 60) || tx.category;
    if (isValidDateKey(date)) tx.date = date;
    this.ui.editingTxId = null;
    this.commit("Transaction updated ✓");
    return true;
  }

  setEditingTransaction(txId) {
    this.ui.editingTxId = txId;
    this.emit();
  }

  deleteTransaction(txId) {
    const exists = this.state.transactions.some((t) => t.id === txId);
    if (!exists) return;
    this.saveUndoSnapshot("transaction deletion");
    this.state.transactions = this.state.transactions.filter((t) => t.id !== txId);
    if (this.ui.editingTxId === txId) this.ui.editingTxId = null;
    this.commit("Transaction removed", { undoable: true });
  }

  setFinanceMonthFilter(monthKey) {
    this.ui.financeMonthFilter = monthKey || "all";
    this.emit();
  }

  /* ------------------------------ Reminders ------------------------------- */

  addReminder({ text, at }) {
    const clean = trimString(text, 240);
    if (!clean || !at || Number.isNaN(new Date(at).getTime())) return false;
    this.state.reminders.push({
      id: uid("rm"),
      text: clean,
      at,
      notified: false,
      done: false,
      snoozedUntil: null,
      createdAt: Date.now(),
    });
    this.commit("Reminder scheduled ✓");
    return true;
  }

  setEditingReminder(reminderId) {
    this.ui.editingReminderId = reminderId;
    this.emit();
  }

  updateReminder(reminderId, { text, at }) {
    const rem = this.state.reminders.find((r) => r.id === reminderId);
    const clean = trimString(text, 240);
    if (!rem || !clean || !at || Number.isNaN(new Date(at).getTime())) return false;
    rem.text = clean;
    rem.at = at;
    rem.notified = false;
    rem.snoozedUntil = null;
    this.ui.editingReminderId = null;
    this.commit("Reminder updated ✓");
    return true;
  }

  markRemindersNotified(dueReminders) {
    if (!dueReminders.length) return;
    const dueIds = new Set(dueReminders.map((r) => r.id));
    let changed = false;
    for (const rem of this.state.reminders) {
      if (dueIds.has(rem.id) && !rem.notified) {
        rem.notified = true;
        changed = true;
      }
    }
    for (const rem of dueReminders) {
      if (!this.ui.dueAlerts.some((a) => a.id === rem.id)) {
        this.ui.dueAlerts.push({ id: rem.id, text: rem.text, at: rem.at });
      }
    }
    if (changed) this.commit();
    else this.emit();
  }

  dismissDueAlert(reminderId) {
    this.ui.dueAlerts = this.ui.dueAlerts.filter((a) => a.id !== reminderId);
    this.emit();
  }

  pushLiveNotices(notices) {
    if (!notices?.length) return;
    let added = false;
    for (const n of notices) {
      if (!this.ui.liveNotices.some((x) => x.key === n.key)) {
        this.ui.liveNotices.unshift({ ...n, createdAt: Date.now() });
        added = true;
      }
    }
    if (this.ui.liveNotices.length > 6) {
      this.ui.liveNotices = this.ui.liveNotices.slice(0, 6);
    }
    if (added) this.emit();
  }

  dismissLiveNotice(key) {
    this.ui.liveNotices = this.ui.liveNotices.filter((n) => n.key !== key);
    this.emit();
  }

  setMobileDensity(density) {
    const valid = new Set(["compact", "cozy", "large"]);
    if (!valid.has(density)) return;
    this.state.profile.mobileDensity = density;
    this.commit(`View scale set to ${density} ✓`);
  }

  updateNotificationPrefs(partial) {
    this.state.profile.notifications = {
      ...(this.state.profile.notifications || {}),
      ...partial,
    };
    this.commit("Notification preferences saved ✓");
  }

  petMina() {
    if (!this.state.profile.mina) {
      this.state.profile.mina = { muted: false, affection: 3 };
    }
    this.state.profile.mina.affection = clamp((this.state.profile.mina.affection || 0) + 1, 0, 100);
    this.commit("", { silent: true });
    return this.state.profile.mina.affection;
  }

  setMinaMuted(muted) {
    if (!this.state.profile.mina) {
      this.state.profile.mina = { muted: false, affection: 3 };
    }
    this.state.profile.mina.muted = Boolean(muted);
    this.commit(muted ? "Luka curled up to sleep 💤" : "Luka woke up and stretched! 🐾", { silent: true });
  }

  toggleReminderDone(reminderId) {
    const rem = this.state.reminders.find((r) => r.id === reminderId);
    if (!rem) return;
    rem.done = !rem.done;
    if (rem.done) {
      rem.notified = true;
      this.ui.dueAlerts = this.ui.dueAlerts.filter((a) => a.id !== reminderId);
    }
    this.commit(rem.done ? "Reminder completed ✓" : "Reminder reopened");
  }

  snoozeReminder(reminderId, minutes = 15) {
    const rem = this.state.reminders.find((r) => r.id === reminderId);
    if (!rem) return;
    rem.snoozedUntil = Date.now() + minutes * 60 * 1000;
    rem.notified = false;
    rem.done = false;
    this.ui.dueAlerts = this.ui.dueAlerts.filter((a) => a.id !== reminderId);
    this.commit(`Snoozed for ${minutes} min`);
  }

  deleteReminder(reminderId) {
    const exists = this.state.reminders.some((r) => r.id === reminderId);
    if (!exists) return;
    this.saveUndoSnapshot("reminder deletion");
    this.state.reminders = this.state.reminders.filter((r) => r.id !== reminderId);
    this.ui.dueAlerts = this.ui.dueAlerts.filter((a) => a.id !== reminderId);
    if (this.ui.editingReminderId === reminderId) this.ui.editingReminderId = null;
    this.commit("Reminder removed", { undoable: true });
  }

  clearCompletedReminders() {
    const doneCount = this.state.reminders.filter((r) => r.done).length;
    if (!doneCount) return;
    this.saveUndoSnapshot("clear completed reminders");
    this.state.reminders = this.state.reminders.filter((r) => !r.done);
    this.commit(`Cleared ${doneCount} completed reminder${doneCount === 1 ? "" : "s"}`, {
      undoable: true,
    });
  }

  /* -------------------------- Profile & Backups --------------------------- */

  updateProfile({ name, targetYear, waterGoal, ambientMotion, mobileDensity }) {
    this.state.profile.name = trimString(name, 80);
    const ty = safeNumber(targetYear, 2027);
    if (ty >= 2020 && ty <= 2100) this.state.profile.targetYear = Math.floor(ty);
    if (waterGoal !== undefined) {
      this.state.profile.waterGoal = clamp(Math.floor(safeNumber(waterGoal, 8)), 1, 16);
    }
    if (ambientMotion !== undefined) {
      this.state.profile.ambientMotion = Boolean(ambientMotion);
    }
    if (mobileDensity && ["compact", "cozy", "large"].includes(mobileDensity)) {
      this.state.profile.mobileDensity = mobileDensity;
    }
    this.commit("Profile saved ✓");
  }

  exportBackupJSON() {
    return JSON.stringify(this.state, null, 2);
  }

  importBackupJSON(jsonText) {
    if (typeof jsonText !== "string" || jsonText.length > MAX_BACKUP_BYTES) {
      return { ok: false, error: "Backup file is too large (max 5 MB)." };
    }
    try {
      const parsed = JSON.parse(jsonText);
      const result = validateBackupPayload(parsed);
      if (!result.valid) {
        return { ok: false, error: result.error };
      }
      if (this.hasAnyLocalData()) {
        savePreImportSnapshot(this.state);
        this.ui.hasPreImportBackup = true;
      }
      this.saveUndoSnapshot("backup import");
      this.state = result.state;
      this.commit("Backup imported & validated ✓", { undoable: true });
      return { ok: true };
    } catch {
      return { ok: false, error: "File is not valid JSON." };
    }
  }

  restorePreImportBackup() {
    const prev = popPreImportSnapshot();
    this.ui.hasPreImportBackup = hasPreImportSnapshot();
    if (!prev) return false;
    this.state = prev;
    this.commit("Restored previous data before last import ✓");
    return true;
  }

  clearAllWorkspaceData() {
    this.saveUndoSnapshot("workspace reset");
    this.state = createDefaultState();
    clearLocalWorkspace();
    this.commit("All local data cleared", { undoable: true });
  }
}
