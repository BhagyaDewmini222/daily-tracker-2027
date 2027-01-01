/**
 * Canonical workspace schema (v2), strict validation, DoS caps, prototype-pollution guards,
 * and backward-compatible migration for legacy v1/v2/v3 JSON backups and Firestore docs.
 */

import { addDays, isValidDateKey, todayKey } from "../utils/date.js";
import { clamp, safeNumber, trimString, uid } from "../utils/format.js";

export const SCHEMA_VERSION = 2;
export const MAX_BACKUP_BYTES = 5 * 1024 * 1024; // 5 MiB safety cap

const LIMITS = {
  routine: 150,
  days: 2000,
  quickTasksPerDay: 200,
  habits: 250,
  habitDates: 2000,
  goals: 500,
  transactions: 10000,
  reminders: 1000,
};

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function createEmptyDay() {
  return {
    routineDoneIds: [],
    routineSnapshot: null,
    quickTasks: [],
    reflection: "",
    focus: "",
    mood: "",
    water: 0,
    photo: "",
  };
}

export function isDayEmpty(day) {
  if (!day || typeof day !== "object") return true;
  return (
    (!day.routineDoneIds || day.routineDoneIds.length === 0) &&
    (!day.quickTasks || day.quickTasks.length === 0) &&
    !String(day.reflection || "").trim() &&
    !String(day.focus || "").trim() &&
    !String(day.mood || "").trim() &&
    !(Number(day.water) > 0) &&
    !String(day.photo || "").trim()
  );
}

export function createDefaultState() {
  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: Date.now(),
    profile: {
      name: "",
      targetYear: 2027,
      waterGoal: 8,
      catPose: "perched",
      ambientMotion: true,
      mobileDensity: "compact",
      notifications: {
        enabled: true,
        sound: true,
        hydrationNudges: true,
        streakGuard: true,
        eveningCheckin: true,
        goalAlerts: true,
      },
      mina: {
        muted: false,
        affection: 3,
      },
    },
    routine: [],
    days: {},
    habits: [],
    goals: [],
    transactions: [],
    reminders: [],
  };
}

const SAFE_IMAGE_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;

function sanitizePhotoDataUrl(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 350000) return "";
  return SAFE_IMAGE_DATA_URL_RE.test(trimmed) ? trimmed : "";
}

function sanitizeId(rawId, prefix) {
  if (typeof rawId !== "string") return uid(prefix);
  const clean = rawId.trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  return clean || uid(prefix);
}

function roundMoney(value) {
  return Math.round(safeNumber(value, 0) * 100) / 100;
}

function sanitizeRoutineItem(raw) {
  if (Array.isArray(raw) && raw.length >= 2) {
    const time = trimString(String(raw[0] ?? ""), 60);
    const task = trimString(String(raw[1] ?? ""), 200);
    if (!task) return null;
    return { id: uid("rt"), time, task };
  }
  if (!raw || typeof raw !== "object") return null;
  const task = trimString(String(raw.task ?? ""), 200);
  const time = trimString(String(raw.time ?? ""), 60);
  if (!task) return null;
  return { id: sanitizeId(raw.id, "rt"), time, task };
}

function sanitizeRoutineList(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (out.length >= LIMITS.routine) break;
    const clean = sanitizeRoutineItem(item);
    if (!clean) continue;
    if (seen.has(clean.id)) clean.id = uid("rt");
    seen.add(clean.id);
    out.push(clean);
  }
  return out;
}

function sanitizeQuickTask(raw) {
  if (typeof raw === "string") {
    const text = trimString(raw, 200);
    return text ? { id: uid("qt"), text, done: false } : null;
  }
  if (!raw || typeof raw !== "object") return null;
  const text = trimString(String(raw.text ?? raw.title ?? ""), 200);
  if (!text) return null;
  return { id: sanitizeId(raw.id, "qt"), text, done: Boolean(raw.done) };
}

function sanitizeDayRecord(raw, routine) {
  const clean = createEmptyDay();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return clean;

  // V2 native format
  if (Array.isArray(raw.routineDoneIds) || Array.isArray(raw.quickTasks)) {
    const doneSet = new Set();
    if (Array.isArray(raw.routineDoneIds)) {
      for (const x of raw.routineDoneIds) {
        if (doneSet.size >= LIMITS.routine) break;
        if (typeof x === "string" && x.trim()) {
          doneSet.add(sanitizeId(x, "rt"));
        }
      }
    }
    clean.routineDoneIds = [...doneSet];
    clean.routineSnapshot = Array.isArray(raw.routineSnapshot)
      ? sanitizeRoutineList(raw.routineSnapshot)
      : null;
    if (clean.routineSnapshot && clean.routineSnapshot.length === 0) {
      clean.routineSnapshot = null;
    }

    const qtSeen = new Set();
    const qts = [];
    if (Array.isArray(raw.quickTasks)) {
      for (const item of raw.quickTasks) {
        if (qts.length >= LIMITS.quickTasksPerDay) break;
        const qt = sanitizeQuickTask(item);
        if (!qt) continue;
        if (qtSeen.has(qt.id)) qt.id = uid("qt");
        qtSeen.add(qt.id);
        qts.push(qt);
      }
    }
    clean.quickTasks = qts;
    clean.reflection = typeof raw.reflection === "string" ? raw.reflection.slice(0, 20000) : "";
    clean.focus = trimString(String(raw.focus ?? ""), 200);
    clean.mood = trimString(String(raw.mood ?? ""), 60);
    clean.water = clamp(Math.floor(safeNumber(raw.water, 0)), 0, 24);
    clean.photo = sanitizePhotoDataUrl(raw.photo);
    return clean;
  }

  // Legacy V1/V3 format: { tasks: string[], done: string[], reflection: string }
  const legacyTasks = Array.isArray(raw.tasks)
    ? raw.tasks
        .slice(0, LIMITS.routine + LIMITS.quickTasksPerDay)
        .map((t) => trimString(String(t ?? ""), 200))
        .filter(Boolean)
    : [];
  const legacyDone = new Set(
    Array.isArray(raw.done) ? raw.done.map((t) => trimString(String(t ?? ""), 200)) : []
  );

  const routineByName = new Map();
  for (const r of routine) {
    if (!routineByName.has(r.task)) routineByName.set(r.task, []);
    routineByName.get(r.task).push(r);
  }
  const usedRoutineIds = new Set();
  const snapshot = [];
  const quickTasks = [];

  for (const taskName of legacyTasks) {
    const candidates = routineByName.get(taskName) || [];
    const match = candidates.find((c) => !usedRoutineIds.has(c.id));
    if (match) {
      usedRoutineIds.add(match.id);
      snapshot.push({ ...match });
      if (legacyDone.has(taskName)) clean.routineDoneIds.push(match.id);
    } else if (quickTasks.length < LIMITS.quickTasksPerDay) {
      quickTasks.push({
        id: uid("qt"),
        text: taskName,
        done: legacyDone.has(taskName),
      });
    }
  }

  clean.routineSnapshot = snapshot.length ? snapshot : null;
  clean.quickTasks = quickTasks;
  clean.reflection = typeof raw.reflection === "string" ? raw.reflection.slice(0, 20000) : "";
  clean.focus = trimString(String(raw.focus ?? ""), 200);
  clean.mood = trimString(String(raw.mood ?? ""), 60);
  clean.water = clamp(Math.floor(safeNumber(raw.water, 0)), 0, 24);
  clean.photo = sanitizePhotoDataUrl(raw.photo);
  return clean;
}

function sanitizeHabit(raw) {
  if (!raw || typeof raw !== "object") return null;
  const name = trimString(String(raw.name ?? ""), 140);
  if (!name) return null;
  const id = sanitizeId(raw.id, "hb");
  const createdAt = safeNumber(raw.createdAt, Date.now());

  const dateSet = new Set();
  if (Array.isArray(raw.completedDates)) {
    for (const d of raw.completedDates) {
      if (dateSet.size >= LIMITS.habitDates) break;
      if (isValidDateKey(d)) dateSet.add(d);
    }
  } else if (isValidDateKey(raw.lastDone)) {
    const streak = clamp(Math.floor(safeNumber(raw.streak, 1)), 1, 366);
    for (let i = 0; i < streak; i++) {
      const k = addDays(raw.lastDone, -i);
      if (k) dateSet.add(k);
    }
  }

  return {
    id,
    name,
    completedDates: [...dateSet].sort(),
    createdAt,
  };
}

function sanitizeGoal(raw) {
  if (typeof raw === "string") {
    const title = trimString(raw, 200);
    if (!title) return null;
    return {
      id: uid("gl"),
      title,
      deadline: "",
      progress: 0,
      completed: false,
      createdAt: Date.now(),
      completedAt: null,
    };
  }
  if (!raw || typeof raw !== "object") return null;
  const title = trimString(String(raw.title ?? ""), 200);
  if (!title) return null;
  const id = sanitizeId(raw.id, "gl");
  const deadline = isValidDateKey(raw.deadline) ? raw.deadline : "";
  const completed = Boolean(raw.completed) || safeNumber(raw.progress, 0) >= 100;
  const progress = completed ? 100 : clamp(Math.round(safeNumber(raw.progress, 0)), 0, 100);
  return {
    id,
    title,
    deadline,
    progress,
    completed,
    createdAt: safeNumber(raw.createdAt, Date.now()),
    completedAt: completed ? safeNumber(raw.completedAt, Date.now()) : null,
  };
}

function sanitizeTransaction(raw, forcedType = null) {
  if (!raw || typeof raw !== "object") return null;
  const type = forcedType || (raw.type === "income" || raw.type === "expense" ? raw.type : null);
  if (!type) return null;
  const desc = trimString(String(raw.desc ?? raw.description ?? ""), 200);
  const amount = roundMoney(raw.amount);
  if (!desc || amount <= 0 || amount > 1e12) return null;
  const id = sanitizeId(raw.id, "tx");
  const date = isValidDateKey(raw.date) ? raw.date : todayKey();
  const category = trimString(String(raw.category ?? "Other"), 60) || "Other";
  return {
    id,
    type,
    desc,
    amount,
    category,
    date,
    createdAt: safeNumber(raw.createdAt, Date.now()),
  };
}

function sanitizeReminder(raw) {
  if (!raw || typeof raw !== "object") return null;
  const text = trimString(String(raw.text ?? ""), 240);
  const at = typeof raw.at === "string" ? raw.at.trim() : "";
  if (!text || !at || Number.isNaN(new Date(at).getTime())) return null;
  const id = sanitizeId(raw.id, "rm");
  const snoozedRaw = raw.snoozedUntil ? safeNumber(raw.snoozedUntil, null) : null;
  return {
    id,
    text,
    at,
    notified: Boolean(raw.notified),
    done: Boolean(raw.done),
    snoozedUntil: snoozedRaw && snoozedRaw > 0 ? snoozedRaw : null,
    createdAt: safeNumber(raw.createdAt, Date.now()),
  };
}

/**
 * Validates and migrates any raw workspace object (v1, v2, v3, partial, or corrupted)
 * into a guaranteed-safe canonical Schema v2 state.
 */
export function migrateAndSanitizeState(raw) {
  const state = createDefaultState();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return state;
  }

  state.updatedAt = safeNumber(raw.updatedAt, Date.now());

  if (raw.profile && typeof raw.profile === "object" && !Array.isArray(raw.profile)) {
    state.profile.name = trimString(String(raw.profile.name ?? ""), 80);
    const ty = safeNumber(raw.profile.targetYear, 2027);
    state.profile.targetYear = ty >= 2020 && ty <= 2100 ? Math.floor(ty) : 2027;
    state.profile.waterGoal = clamp(Math.floor(safeNumber(raw.profile.waterGoal, 8)), 1, 16);
    const validPoses = new Set(["perched", "stargazing", "curled"]);
    state.profile.catPose = validPoses.has(raw.profile.catPose) ? raw.profile.catPose : "perched";
    state.profile.ambientMotion = raw.profile.ambientMotion !== false;
    const validDensity = new Set(["compact", "cozy", "large"]);
    state.profile.mobileDensity = validDensity.has(raw.profile.mobileDensity)
      ? raw.profile.mobileDensity
      : "compact";
    const nRaw = raw.profile.notifications && typeof raw.profile.notifications === "object"
      ? raw.profile.notifications
      : {};
    state.profile.notifications = {
      enabled: nRaw.enabled !== false,
      sound: nRaw.sound !== false,
      hydrationNudges: nRaw.hydrationNudges !== false,
      streakGuard: nRaw.streakGuard !== false,
      eveningCheckin: nRaw.eveningCheckin !== false,
      goalAlerts: nRaw.goalAlerts !== false,
    };
    const mRaw = raw.profile.mina && typeof raw.profile.mina === "object" ? raw.profile.mina : {};
    state.profile.mina = {
      muted: Boolean(mRaw.muted),
      affection: clamp(Math.floor(safeNumber(mRaw.affection, 3)), 0, 100),
    };
  }

  state.routine = sanitizeRoutineList(raw.routine);

  // Days map (prototype-pollution safe & capped)
  const days = {};
  let dayCount = 0;
  if (raw.days && typeof raw.days === "object" && !Array.isArray(raw.days)) {
    for (const [dateKey, dayVal] of Object.entries(raw.days)) {
      if (dayCount >= LIMITS.days) break;
      if (FORBIDDEN_KEYS.has(dateKey) || !isValidDateKey(dateKey)) continue;
      const cleanDay = sanitizeDayRecord(dayVal, state.routine);
      if (!isDayEmpty(cleanDay)) {
        days[dateKey] = cleanDay;
        dayCount += 1;
      }
    }
  }

  const ensureDay = (k) => {
    if (!days[k]) {
      if (dayCount >= LIMITS.days) return null;
      days[k] = createEmptyDay();
      dayCount += 1;
    }
    return days[k];
  };

  if (raw.notes && typeof raw.notes === "object" && !Array.isArray(raw.notes)) {
    for (const [k, text] of Object.entries(raw.notes)) {
      if (FORBIDDEN_KEYS.has(k) || !isValidDateKey(k) || typeof text !== "string" || !text.trim()) continue;
      const day = ensureDay(k);
      if (day && !day.reflection) day.reflection = text.slice(0, 20000);
    }
  }
  if (raw.focus && typeof raw.focus === "object" && !Array.isArray(raw.focus)) {
    for (const [k, text] of Object.entries(raw.focus)) {
      if (FORBIDDEN_KEYS.has(k) || !isValidDateKey(k) || typeof text !== "string" || !text.trim()) continue;
      const day = ensureDay(k);
      if (day && !day.focus) day.focus = trimString(text, 200);
    }
  }
  if (raw.moods && typeof raw.moods === "object" && !Array.isArray(raw.moods)) {
    for (const [k, mood] of Object.entries(raw.moods)) {
      if (FORBIDDEN_KEYS.has(k) || !isValidDateKey(k) || typeof mood !== "string" || !mood.trim()) continue;
      const day = ensureDay(k);
      if (day && !day.mood) day.mood = trimString(mood, 60);
    }
  }
  state.days = days;

  // Habits
  if (Array.isArray(raw.habits)) {
    const seen = new Set();
    for (const item of raw.habits) {
      if (state.habits.length >= LIMITS.habits) break;
      const h = sanitizeHabit(item);
      if (!h) continue;
      if (seen.has(h.id)) h.id = uid("hb");
      seen.add(h.id);
      state.habits.push(h);
    }
  }

  // Goals
  if (Array.isArray(raw.goals)) {
    const seen = new Set();
    for (const item of raw.goals) {
      if (state.goals.length >= LIMITS.goals) break;
      const g = sanitizeGoal(item);
      if (!g) continue;
      if (seen.has(g.id)) g.id = uid("gl");
      seen.add(g.id);
      state.goals.push(g);
    }
  }

  // Transactions (v2 unified OR legacy income[] + expenses[])
  const txSeen = new Set();
  const pushTx = (rawTx, forcedType = null) => {
    if (state.transactions.length >= LIMITS.transactions) return;
    const clean = sanitizeTransaction(rawTx, forcedType);
    if (!clean) return;
    if (txSeen.has(clean.id)) clean.id = uid("tx");
    txSeen.add(clean.id);
    state.transactions.push(clean);
  };

  if (Array.isArray(raw.transactions)) {
    for (const t of raw.transactions) pushTx(t);
  } else {
    if (Array.isArray(raw.income)) {
      for (const t of raw.income) pushTx(t, "income");
    }
    if (Array.isArray(raw.expenses)) {
      for (const t of raw.expenses) pushTx(t, "expense");
    }
  }

  // Reminders
  if (Array.isArray(raw.reminders)) {
    const seen = new Set();
    for (const item of raw.reminders) {
      if (state.reminders.length >= LIMITS.reminders) break;
      const r = sanitizeReminder(item);
      if (!r) continue;
      if (seen.has(r.id)) r.id = uid("rm");
      seen.add(r.id);
      state.reminders.push(r);
    }
  }

  return state;
}

export function validateBackupPayload(parsed) {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { valid: false, error: "Backup file must be a JSON object." };
  }
  const recognizedKeys = [
    "schemaVersion",
    "profile",
    "routine",
    "days",
    "habits",
    "goals",
    "transactions",
    "income",
    "expenses",
    "reminders",
    "notes",
    "focus",
    "moods",
  ];
  const hasAny = recognizedKeys.some((k) => Object.prototype.hasOwnProperty.call(parsed, k));
  if (!hasAny) {
    return { valid: false, error: "File does not contain recognized MY 2027 tracker fields." };
  }
  return { valid: true, state: migrateAndSanitizeState(parsed) };
}
