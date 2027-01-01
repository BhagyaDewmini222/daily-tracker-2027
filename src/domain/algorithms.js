/**
 * Pure domain algorithms for MY 2027:
 * - Day task evaluation & duplicate-safe completion percentage
 * - Consecutive-day habit streak & milestone calculation
 * - Goal progress, completion & deadline tracking
 * - Weekly, Monthly, and Yearly progress analytics
 * - LKR finance aggregation, filtering & category breakdown
 * - Journal entry indexing & mood analytics
 * - Reminder due-time evaluation
 */

import {
  addDays,
  dayOfYear,
  daysInMonth,
  daysInYear,
  daysLeftInYear,
  diffDays,
  formatShortWeekday,
  getLastNDays,
  getMonthDateKeys,
  isPastDate,
  isValidDateKey,
  todayKey,
} from "../utils/date.js";
import { clamp } from "../utils/format.js";
import { createEmptyDay } from "./schema.js";

/* -------------------------------------------------------------------------- */
/*  Daily Tasks & Progress                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Returns the effective routine items for a given dateKey:
 * - If dateKey is in the past and has a saved `routineSnapshot`, preserves that historical snapshot.
 * - Otherwise uses the current `state.routine`.
 */
export function getEffectiveRoutine(state, dateKey, refToday = todayKey()) {
  const day = state.days[dateKey];
  if (day?.routineSnapshot?.length && isPastDate(dateKey, refToday)) {
    return day.routineSnapshot;
  }
  return state.routine || [];
}

export function getDayRecord(state, dateKey) {
  return state.days[dateKey] || createEmptyDay();
}

export function getDaySummary(state, dateKey, refToday = todayKey()) {
  const day = getDayRecord(state, dateKey);
  const routineItems = getEffectiveRoutine(state, dateKey, refToday);
  const doneSet = new Set(day.routineDoneIds || []);

  const routineTasks = routineItems.map((item) => ({
    id: item.id,
    time: item.time,
    task: item.task,
    done: doneSet.has(item.id),
  }));

  const quickTasks = (day.quickTasks || []).map((qt) => ({
    id: qt.id,
    text: qt.text,
    done: Boolean(qt.done),
  }));

  const total = routineTasks.length + quickTasks.length;
  const completed =
    routineTasks.filter((t) => t.done).length + quickTasks.filter((t) => t.done).length;
  const percent = total > 0 ? clamp(Math.round((completed / total) * 100), 0, 100) : 0;

  const water = clamp(Math.floor(Number(day.water) || 0), 0, 24);
  const photo = typeof day.photo === "string" ? day.photo : "";

  const hasActivity =
    completed > 0 ||
    quickTasks.length > 0 ||
    Boolean(day.reflection?.trim()) ||
    Boolean(day.focus?.trim()) ||
    Boolean(day.mood?.trim()) ||
    water > 0 ||
    Boolean(photo);

  return {
    dateKey,
    routineTasks,
    quickTasks,
    total,
    completed,
    percent,
    reflection: day.reflection || "",
    focus: day.focus || "",
    mood: day.mood || "",
    water,
    photo,
    hasActivity,
  };
}

export function getMotivationalMessage(percent, total) {
  if (total === 0) return "Set up your timetable or add a quick task to begin.";
  if (percent === 0) return "Start with one small task. Momentum follows action.";
  if (percent < 40) return "Good start — keep stacking small wins.";
  if (percent < 75) return "Solid rhythm today. Stay steady and finish strong.";
  if (percent < 100) return "Almost there — just a few items left!";
  return "100% completed! Incredible discipline today. 🐈‍⬛✨";
}

/* -------------------------------------------------------------------------- */
/*  Habits & Consecutive Streak Engine                                        */
/* -------------------------------------------------------------------------- */

export const HABIT_MILESTONES = [
  { days: 7, icon: "✨", label: "7-Day Spark" },
  { days: 30, icon: "🌙", label: "30-Day Moon" },
  { days: 100, icon: "👑", label: "100-Day Crown" },
];

export function computeHabitStats(habit, refDateKey = todayKey()) {
  const uniqueDates = [...new Set((habit.completedDates || []).filter(isValidDateKey))].sort();
  const dateSet = new Set(uniqueDates);
  const doneToday = dateSet.has(refDateKey);

  // Current streak: consecutive days ending at refDateKey (if done today)
  // OR ending at yesterday (streak still alive until end of today!).
  let currentStreak = 0;
  const yesterday = addDays(refDateKey, -1);
  let cursor = doneToday ? refDateKey : dateSet.has(yesterday) ? yesterday : null;

  while (cursor && dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  // Best streak ever across all sorted uniqueDates
  let bestStreak = 0;
  let run = 0;
  for (let i = 0; i < uniqueDates.length; i++) {
    if (i === 0 || diffDays(uniqueDates[i - 1], uniqueDates[i]) === 1) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > bestStreak) bestStreak = run;
  }

  // Unlocked milestones based on bestStreak (once earned, never lost!)
  const unlockedMilestones = HABIT_MILESTONES.filter((m) => bestStreak >= m.days);
  const nextMilestone = HABIT_MILESTONES.find((m) => currentStreak < m.days) || null;

  return {
    doneToday,
    currentStreak,
    bestStreak,
    totalCompletions: uniqueDates.length,
    unlockedMilestones,
    nextMilestone,
    last7Days: getLastNDays(7, refDateKey).map((d) => ({
      dateKey: d,
      done: dateSet.has(d),
    })),
  };
}

export function toggleHabitDate(completedDates, dateKey) {
  const set = new Set((completedDates || []).filter(isValidDateKey));
  if (set.has(dateKey)) {
    set.delete(dateKey);
  } else {
    set.add(dateKey);
  }
  return [...set].sort();
}

/* -------------------------------------------------------------------------- */
/*  Goals Engine                                                              */
/* -------------------------------------------------------------------------- */

export function enrichGoal(goal, refDateKey = todayKey()) {
  const daysRemaining = goal.deadline ? diffDays(refDateKey, goal.deadline) : null;
  const isOverdue = !goal.completed && daysRemaining !== null && daysRemaining < 0;
  const isDueToday = !goal.completed && daysRemaining === 0;
  return {
    ...goal,
    daysRemaining,
    isOverdue,
    isDueToday,
  };
}

export function sortGoals(goals, refDateKey = todayKey()) {
  return goals.map((g) => enrichGoal(g, refDateKey)).sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    if (a.deadline && b.deadline) return a.deadline.localeCompare(b.deadline);
    if (a.deadline) return -1;
    if (b.deadline) return 1;
    return b.createdAt - a.createdAt;
  });
}

/* -------------------------------------------------------------------------- */
/*  Progress & Analytics Engine (Weekly, Monthly, Yearly)                     */
/* -------------------------------------------------------------------------- */

export function computeWeeklyAnalytics(state, refDateKey = todayKey()) {
  const keys = getLastNDays(7, refDateKey);
  const days = keys.map((dateKey) => {
    const summary = getDaySummary(state, dateKey, refDateKey);
    return {
      dateKey,
      weekday: formatShortWeekday(dateKey),
      percent: summary.percent,
      completed: summary.completed,
      total: summary.total,
    };
  });

  const avgPercent = Math.round(days.reduce((sum, d) => sum + d.percent, 0) / days.length);
  const tasksCompleted = days.reduce((sum, d) => sum + d.completed, 0);
  const activeDays = days.filter((d) => d.completed > 0).length;

  // Daily consistency streak (consecutive days with >= 1 task completed)
  let dailyStreak = 0;
  const todaySummary = getDaySummary(state, refDateKey, refDateKey);
  let cursor = todaySummary.completed > 0 ? refDateKey : addDays(refDateKey, -1);
  for (let i = 0; i < 400; i++) {
    if (!cursor) break;
    const s = getDaySummary(state, cursor, refDateKey);
    if (s.completed > 0) {
      dailyStreak += 1;
      cursor = addDays(cursor, -1);
    } else {
      break;
    }
  }

  return {
    days,
    avgPercent,
    tasksCompleted,
    activeDays,
    dailyStreak,
  };
}

export function computeMonthlyAnalytics(state, year, monthIndex, refDateKey = todayKey()) {
  const keys = getMonthDateKeys(year, monthIndex);
  const monthKey = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
  let activeDays = 0;
  let totalCompleted = 0;
  let percentSum = 0;
  let bestDay = null;
  const moodCounts = {};

  for (const k of keys) {
    const s = getDaySummary(state, k, refDateKey);
    if (s.completed > 0) {
      activeDays += 1;
      totalCompleted += s.completed;
      percentSum += s.percent;
      if (!bestDay || s.percent > bestDay.percent || (s.percent === bestDay.percent && s.completed > bestDay.completed)) {
        bestDay = { dateKey: k, percent: s.percent, completed: s.completed };
      }
    }
    if (s.mood) {
      moodCounts[s.mood] = (moodCounts[s.mood] || 0) + 1;
    }
  }

  const avgActivePercent = activeDays > 0 ? Math.round(percentSum / activeDays) : 0;

  return {
    monthKey,
    totalDaysInMonth: daysInMonth(year, monthIndex),
    activeDays,
    totalCompleted,
    avgActivePercent,
    bestDay,
    moodCounts,
  };
}

export function computeYearAnalytics(state, refDateKey = todayKey(), targetYear = 2027) {
  const totalDays = daysInYear(targetYear);
  const currentDay = dayOfYear(refDateKey, targetYear);
  const daysLeft = daysLeftInYear(refDateKey, targetYear);
  const yearPrefix = `${targetYear}-`;

  let activeDays = 0;
  let totalCompleted = 0;
  let journalCount = 0;

  for (const dateKey of Object.keys(state.days || {})) {
    if (!dateKey.startsWith(yearPrefix)) continue;
    const s = getDaySummary(state, dateKey, refDateKey);
    if (s.completed > 0) {
      activeDays += 1;
      totalCompleted += s.completed;
    }
    if (s.reflection.trim()) journalCount += 1;
  }

  return {
    targetYear,
    currentDay,
    totalDays,
    yearPercent: clamp(Math.round((currentDay / totalDays) * 100), 0, 100),
    daysLeft,
    activeDays,
    totalCompleted,
    journalCount,
  };
}

/* -------------------------------------------------------------------------- */
/*  Money / Budget Engine (LKR)                                               */
/* -------------------------------------------------------------------------- */

export function computeFinanceSummary(transactions, monthFilter = "all") {
  const list = Array.isArray(transactions) ? transactions : [];
  const filtered =
    monthFilter && monthFilter !== "all"
      ? list.filter((tx) => tx.date && tx.date.startsWith(monthFilter))
      : [...list];

  filtered.sort((a, b) => {
    const dateCmp = String(b.date || "").localeCompare(String(a.date || ""));
    if (dateCmp !== 0) return dateCmp;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });

  let totalIncomeCents = 0;
  let totalExpenseCents = 0;
  const expenseByCategoryCents = {};

  for (const tx of filtered) {
    const cents = Math.round((Number(tx.amount) || 0) * 100);
    if (cents <= 0) continue;
    if (tx.type === "income") {
      totalIncomeCents += cents;
    } else if (tx.type === "expense") {
      totalExpenseCents += cents;
      const cat = tx.category || "Other";
      expenseByCategoryCents[cat] = (expenseByCategoryCents[cat] || 0) + cents;
    }
  }

  const totalIncome = totalIncomeCents / 100;
  const totalExpense = totalExpenseCents / 100;
  const balance = (totalIncomeCents - totalExpenseCents) / 100;
  const savingsRate =
    totalIncomeCents > 0
      ? clamp(Math.round(((totalIncomeCents - totalExpenseCents) / totalIncomeCents) * 100), -999, 100)
      : 0;

  // Collect all distinct YYYY-MM months available for filter dropdown
  const availableMonths = [
    ...new Set(list.map((tx) => (tx.date ? tx.date.slice(0, 7) : null)).filter(Boolean)),
  ].sort((a, b) => b.localeCompare(a));

  const categoryBreakdown = Object.entries(expenseByCategoryCents)
    .map(([category, cents]) => ({
      category,
      amount: cents / 100,
      share: totalExpenseCents > 0 ? Math.round((cents / totalExpenseCents) * 100) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    totalIncome,
    totalExpense,
    balance,
    savingsRate,
    transactions: filtered,
    availableMonths,
    categoryBreakdown,
  };
}

/* -------------------------------------------------------------------------- */
/*  Journal & Mood Aggregators                                                */
/* -------------------------------------------------------------------------- */

export function getJournalEntries(state, searchQuery = "") {
  const q = searchQuery.trim().toLowerCase();
  const entries = [];
  for (const [dateKey, day] of Object.entries(state.days || {})) {
    const text = (day?.reflection || "").trim();
    if (!text) continue;
    if (q && !text.toLowerCase().includes(q) && !dateKey.includes(q)) continue;
    entries.push({
      dateKey,
      text,
      mood: day.mood || "",
      focus: day.focus || "",
      wordCount: text.split(/\s+/).filter(Boolean).length,
    });
  }
  entries.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  return entries;
}

export function getMoodHistory(state, monthKey) {
  const entries = [];
  const counts = {};
  for (const [dateKey, day] of Object.entries(state.days || {})) {
    if (!day?.mood) continue;
    if (monthKey && monthKey !== "all" && !dateKey.startsWith(monthKey)) continue;
    entries.push({ dateKey, mood: day.mood });
    counts[day.mood] = (counts[day.mood] || 0) + 1;
  }
  entries.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  const summary = Object.entries(counts)
    .map(([mood, count]) => ({
      mood,
      count,
      share: entries.length ? Math.round((count / entries.length) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  return { entries, summary, total: entries.length };
}

/* -------------------------------------------------------------------------- */
/*  Reminders Engine                                                          */
/* -------------------------------------------------------------------------- */

export function getDueReminders(reminders, nowMs = Date.now()) {
  if (!Array.isArray(reminders)) return [];
  return reminders.filter((r) => {
    if (r.done || r.notified) return false;
    const dueTime = r.snoozedUntil || new Date(r.at).getTime();
    return Number.isFinite(dueTime) && dueTime <= nowMs;
  });
}

export function sortReminders(reminders) {
  return [...(reminders || [])].sort((a, b) => {
    if (Boolean(a.done) !== Boolean(b.done)) return a.done ? 1 : -1;
    return new Date(a.at).getTime() - new Date(b.at).getTime();
  });
}

/* -------------------------------------------------------------------------- */
/*  Witch's Familiar XP, Level, Arcane Score, Hydration, Carryover & Upcoming */
/* -------------------------------------------------------------------------- */

const FAMILIAR_RANKS = [
  "Midnight Kitten",
  "Moon Seeker",
  "Velvet Apprentice",
  "Twilight Ritualist",
  "Shadow Familiar",
  "Amethyst Mystic",
  "Night Sovereign",
  "Astral Archmage",
];

export function computeUserLevel(state) {
  let xp = 0;
  const waterGoal = clamp(Number(state.profile?.waterGoal) || 8, 1, 16);

  for (const day of Object.values(state.days || {})) {
    xp += (day.routineDoneIds?.length || 0) * 10;
    xp += (day.quickTasks || []).filter((q) => q.done).length * 10;
    if (day.reflection?.trim()) xp += 20;
    if (day.mood?.trim()) xp += 5;
    if (day.focus?.trim()) xp += 5;
    if ((Number(day.water) || 0) >= waterGoal) xp += 15;
  }

  for (const h of state.habits || []) {
    xp += (h.completedDates?.length || 0) * 15;
  }

  for (const g of state.goals || []) {
    if (g.completed) xp += 100;
    else xp += Math.floor((Number(g.progress) || 0) / 25) * 15;
  }

  const xpPerLevel = 250;
  const level = Math.floor(xp / xpPerLevel) + 1;
  const currentLevelXp = xp % xpPerLevel;
  const xpToNext = xpPerLevel - currentLevelXp;
  const percent = clamp(Math.round((currentLevelXp / xpPerLevel) * 100), 0, 100);
  const rank = FAMILIAR_RANKS[Math.min(level - 1, FAMILIAR_RANKS.length - 1)];

  return { xp, level, rank, currentLevelXp, xpToNext, percent };
}

export function computeArcaneScore(state, dateKey, refToday = todayKey()) {
  const summary = getDaySummary(state, dateKey, refToday);
  const waterGoal = clamp(Number(state.profile?.waterGoal) || 8, 1, 16);

  // 1. Checklist (35%)
  const tasksPct = summary.total > 0 ? summary.percent : 0;

  // 2. Habits (30%)
  const habits = state.habits || [];
  let habitsDone = 0;
  let bestStreak = 0;
  for (const h of habits) {
    const stats = computeHabitStats(h, refToday);
    if (h.completedDates?.includes(dateKey)) habitsDone += 1;
    if (stats.bestStreak > bestStreak) bestStreak = stats.bestStreak;
  }
  const habitsPct = habits.length > 0 ? Math.round((habitsDone / habits.length) * 100) : 0;

  // 3. Water (20%)
  const waterPct = clamp(Math.round((summary.water / waterGoal) * 100), 0, 100);

  // 4. Mood (15%)
  const moodPct = summary.mood ? 100 : 0;

  const score = clamp(
    Math.round(tasksPct * 0.35 + habitsPct * 0.3 + waterPct * 0.2 + moodPct * 0.15),
    0,
    100
  );

  return {
    score,
    tasksPct,
    habitsPct,
    habitsDone,
    habitsTotal: habits.length,
    waterPct,
    water: summary.water,
    waterGoal,
    moodPct,
    bestStreak,
  };
}

export function getWeeklyHydration(state, refDateKey = todayKey()) {
  const waterGoal = clamp(Number(state.profile?.waterGoal) || 8, 1, 16);
  return getLastNDays(7, refDateKey).map((dateKey) => {
    const water = clamp(Math.floor(Number(state.days?.[dateKey]?.water) || 0), 0, 24);
    return {
      dateKey,
      letter: formatShortWeekday(dateKey).slice(0, 1),
      water,
      percent: clamp(Math.round((water / waterGoal) * 100), 0, 100),
    };
  });
}

export function getWeeklyMoodStrip(state, refDateKey = todayKey()) {
  return getLastNDays(7, refDateKey).map((dateKey) => ({
    dateKey,
    letter: formatShortWeekday(dateKey).slice(0, 1),
    mood: state.days?.[dateKey]?.mood || "",
  }));
}

/**
 * Finds unfinished quick tasks from the past 7 days before `refToday`.
 */
export function getUnfinishedCarryoverTasks(state, refToday = todayKey()) {
  const items = [];
  for (let offset = 1; offset <= 7; offset++) {
    const d = addDays(refToday, -offset);
    if (!d) continue;
    const day = state.days?.[d];
    if (!day?.quickTasks?.length) continue;
    for (const qt of day.quickTasks) {
      if (!qt.done) {
        items.push({ fromDate: d, id: qt.id, text: qt.text });
      }
    }
  }
  return items;
}

/**
 * Upcoming reminders and goal deadlines within the next `daysAhead` days.
 */
export function getUpcomingItems(state, refToday = todayKey(), daysAhead = 7) {
  const out = [];
  const endDate = addDays(refToday, daysAhead);

  for (const r of state.reminders || []) {
    if (r.done) continue;
    const dt = new Date(r.snoozedUntil || r.at);
    if (Number.isNaN(dt.getTime())) continue;
    const dKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(
      dt.getDate()
    ).padStart(2, "0")}`;
    const diff = diffDays(refToday, dKey);
    if (diff >= 0 && diff <= daysAhead) {
      out.push({
        kind: "reminder",
        id: r.id,
        title: r.text,
        dateKey: dKey,
        timeLabel: dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        sortMs: dt.getTime(),
      });
    }
  }

  for (const g of state.goals || []) {
    if (g.completed || !g.deadline) continue;
    if (g.deadline >= refToday && g.deadline <= endDate) {
      out.push({
        kind: "goal",
        id: g.id,
        title: g.title,
        dateKey: g.deadline,
        timeLabel: `${g.progress}%`,
        sortMs: new Date(`${g.deadline}T23:59:00`).getTime(),
      });
    }
  }

  out.sort((a, b) => a.sortMs - b.sortMs);
  return out;
}

/**
 * Context-aware Decision Engine for the floating Black Cat Spirit guide.
 * Evaluates live workspace state and returns the highest-impact next action + helpful options
 * so the user never feels stuck deciding what to do next.
 */
export function decideNextAction(state, ui) {
  const today = ui?.today || todayKey();
  const summary = getDaySummary(state, today, today);
  const waterGoal = clamp(Number(state.profile?.waterGoal) || 8, 1, 16);
  const carryover = getUnfinishedCarryoverTasks(state, today);
  const dueReminders = getDueReminders(state.reminders || [], Date.now());
  const pendingGoals = sortGoals(state.goals || [], today).filter((g) => !g.completed);

  // 1. Urgent due reminder
  if (dueReminders.length > 0) {
    return {
      priority: "urgent",
      title: `Handle due reminder: "${dueReminders[0].text}"`,
      reason: "This reminder is due right now.",
      actionLabel: "Open Reminders",
      actionType: "navigate",
      target: "Reminders",
    };
  }

  // 2. No timetable built yet
  if (!state.routine || state.routine.length === 0) {
    return {
      priority: "setup",
      title: "Build your daily timetable first",
      reason: "A clear daily schedule unlocks automatic checklists, XP, and daily rhythm.",
      actionLabel: "Open Timetable Builder",
      actionType: "open-timetable",
      target: "Home",
    };
  }

  // 3. Unfinished tasks carried over from earlier days
  if (carryover.length > 0) {
    return {
      priority: "carryover",
      title: `Carry over ${carryover.length} unfinished task${carryover.length === 1 ? "" : "s"}`,
      reason: "Pull loose tasks from earlier days into today so nothing slips.",
      actionLabel: "Bring them to today",
      actionType: "bring-carryover",
      target: "Home",
    };
  }

  // 4. Daily #1 focus not set
  if (!summary.focus) {
    return {
      priority: "focus",
      title: "Set your #1 focus for today",
      reason: "Choosing one main target eliminates hesitation for the rest of the day.",
      actionLabel: "Set Daily Focus",
      actionType: "focus-home",
      target: "Home",
    };
  }

  // 5. Next unchecked routine or quick task
  const nextRoutine = summary.routineTasks.find((t) => !t.done);
  if (nextRoutine) {
    return {
      priority: "task",
      title: `Next ritual: ${nextRoutine.task}`,
      reason: nextRoutine.time
        ? `Scheduled around ${nextRoutine.time} (${summary.completed}/${summary.total} done today).`
        : `${summary.completed} of ${summary.total} tasks completed today.`,
      actionLabel: "Go to Checklist",
      actionType: "scroll-checklist",
      target: "Home",
    };
  }

  const nextQuick = summary.quickTasks.find((qt) => !qt.done);
  if (nextQuick) {
    return {
      priority: "task",
      title: `Finish quick task: ${nextQuick.text}`,
      reason: "Clear this quick task to push toward a 100% star day.",
      actionLabel: "Go to Checklist",
      actionType: "scroll-checklist",
      target: "Home",
    };
  }

  // 6. Unfinished habit today
  const nextHabit = (state.habits || []).find((h) => !h.completedDates?.includes(today));
  if (nextHabit) {
    return {
      priority: "habit",
      title: `Keep your streak: ${nextHabit.name}`,
      reason: "Check off this habit before midnight to grow your streak.",
      actionLabel: "Open Habits",
      actionType: "navigate",
      target: "Habits",
    };
  }

  // 7. Hydration behind goal
  if (summary.water < waterGoal) {
    return {
      priority: "water",
      title: `Drink glass ${summary.water + 1} of ${waterGoal}`,
      reason: "Quick hydration boosts focus and raises your Arcane Score.",
      actionLabel: "+1 Glass Water",
      actionType: "add-water",
      target: "Home",
    };
  }

  // 8. Mood not logged
  if (!summary.mood) {
    return {
      priority: "mood",
      title: "Log how you feel today",
      reason: "Tracking your mood builds your monthly emotional insight chart.",
      actionLabel: "Track Mood",
      actionType: "navigate",
      target: "Mood",
    };
  }

  // 9. Journal reflection not written
  if (!summary.reflection.trim()) {
    return {
      priority: "journal",
      title: "Write a short evening reflection",
      reason: "Capture 2–3 lines in your Journal to lock in +20 XP.",
      actionLabel: "Open Journal",
      actionType: "navigate",
      target: "Journal",
    };
  }

  // 10. Advance an active goal
  if (pendingGoals.length > 0) {
    return {
      priority: "goal",
      title: `Advance goal: ${pendingGoals[0].title}`,
      reason: `Currently at ${pendingGoals[0].progress}% progress.`,
      actionLabel: "Open Goals",
      actionType: "navigate",
      target: "Goals",
    };
  }

  return {
    priority: "complete",
    title: "All daily rituals complete! ✨",
    reason: "You conquered today's schedule. Review your Insights or rest peacefully.",
    actionLabel: "View Insights",
    actionType: "navigate",
    target: "Progress",
  };
}
