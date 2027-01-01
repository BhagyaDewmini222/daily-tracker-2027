/**
 * Adaptive Personal Intelligence & Predictive Forecasting Engine for MY 2027.
 * Pure, deterministic, zero-dependency algorithms (< 2ms on budget Android phones):
 * 1. Exponential-Recency Momentum & Consistency Index (14-day window + grade S/A/B/C)
 * 2. Burnout & Overload Early-Warning Detector (mood, hydration, carryover pile-up)
 * 3. Habit Resilience, Weekday Pattern & Streak-Risk Forecast
 * 4. Goal Velocity & Required Daily Pace Forecaster
 * 5. Monthly LKR Burn-Rate & End-of-Month Balance Projection (integer-cent accurate)
 * 6. Multi-Factor Smart Priority Action Queue (shared by Home, Insights & Luka!)
 */

import {
  computeFinanceSummary,
  computeHabitStats,
  getDaySummary,
  getDueReminders,
  getUnfinishedCarryoverTasks,
  sortGoals,
} from "./algorithms.js";
import { addDays, diffDays, getMonthDateKeys, parseDateKey, todayKey } from "../utils/date.js";

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function moodWellnessScore(moodStr) {
  if (!moodStr) return null;
  if (/(Amazing|Happy|Energetic|Grateful|Calm|😍|😊|⚡|😌)/.test(moodStr)) return 95;
  if (/(Okay|Neutral|😐)/.test(moodStr)) return 65;
  if (/(Tired|Stressed|Sad|Anxious|😔|😤|😴|😢)/.test(moodStr)) return 28;
  return 70;
}

function isHeavyMood(moodStr) {
  return Boolean(moodStr && /(Sad|Stressed|Tired|Anxious|😔|😤|😴|😢)/.test(moodStr));
}

function computeCompositeDayQuality(state, dateKey, refToday) {
  const sum = getDaySummary(state, dateKey, refToday);
  const waterGoal = Number(state.profile?.waterGoal) || 8;
  const habits = state.habits || [];
  const habitsDone = habits.filter((h) => (h.completedDates || []).includes(dateKey)).length;

  const hasChecklist = sum.total > 0;
  const hasHabits = habits.length > 0;
  const hasWater = sum.water > 0;
  const moodVal = moodWellnessScore(sum.mood);
  const hasAny = sum.hasActivity || habitsDone > 0;

  if (!hasAny) {
    return { active: false, score: 0, sum, habitsDone };
  }

  let weighted = 0;
  let totalWeight = 0;
  if (hasChecklist) {
    weighted += sum.percent * 0.45;
    totalWeight += 0.45;
  }
  if (hasHabits) {
    weighted += (habitsDone / habits.length) * 100 * 0.25;
    totalWeight += 0.25;
  }
  if (hasWater) {
    weighted += Math.min(1, sum.water / waterGoal) * 100 * 0.15;
    totalWeight += 0.15;
  }
  if (moodVal !== null) {
    weighted += moodVal * 0.15;
    totalWeight += 0.15;
  }

  const score = totalWeight > 0 ? Math.round(weighted / totalWeight) : 0;
  return { active: true, score, sum, habitsDone };
}

/**
 * 1. Exponentially-weighted 14-day Momentum & Consistency Index.
 */
export function computeMomentumIndex(state, refToday = todayKey()) {
  const decay = 0.22;
  let weightedSum = 0;
  let weightTotal = 0;
  let cur7Sum = 0;
  let cur7Active = 0;
  let prev7Sum = 0;
  let prev7Active = 0;
  let totalActive14 = 0;

  for (let i = 0; i < 14; i++) {
    const dk = addDays(refToday, -i);
    const q = computeCompositeDayQuality(state, dk, refToday);
    if (q.active) totalActive14 += 1;
    if (i < 7) {
      const w = Math.exp(-decay * i);
      // Only include active days + today so brand-new users aren't unfairly zeroed by days before they started
      if (q.active || i === 0) {
        weightedSum += q.score * w;
        weightTotal += w;
      }
      if (q.active) {
        cur7Sum += q.score;
        cur7Active += 1;
      }
    } else if (q.active) {
      prev7Sum += q.score;
      prev7Active += 1;
    }
  }

  const momentumScore = weightTotal > 0 ? Math.round(weightedSum / weightTotal) : 0;
  const cur7Avg = cur7Active > 0 ? Math.round(cur7Sum / cur7Active) : 0;
  const prev7Avg = prev7Active > 0 ? Math.round(prev7Sum / prev7Active) : cur7Avg;
  const trendDelta = prev7Active > 0 ? cur7Avg - prev7Avg : 0;
  const trend = trendDelta >= 4 ? "rising" : trendDelta <= -4 ? "dip" : "steady";

  let grade = "New";
  if (totalActive14 > 0) {
    if (momentumScore >= 85) grade = "S";
    else if (momentumScore >= 70) grade = "A";
    else if (momentumScore >= 52) grade = "B";
    else grade = "C";
  }

  return {
    momentumScore,
    cur7Avg,
    prev7Avg,
    trendDelta,
    trend,
    grade,
    activeDays14: totalActive14,
  };
}

/**
 * 2. Burnout & Overload Early-Warning Detector.
 */
export function detectBurnoutRisk(state, refToday = todayKey()) {
  let heavyMoodDays = 0;
  let lowWaterDays = 0;
  let trackedDays = 0;
  const waterGoal = Number(state.profile?.waterGoal) || 8;

  for (let i = 0; i < 5; i++) {
    const dk = addDays(refToday, -i);
    const sum = getDaySummary(state, dk, refToday);
    if (sum.hasActivity) trackedDays += 1;
    if (isHeavyMood(sum.mood)) heavyMoodDays += 1;
    if (i > 0 && sum.hasActivity && sum.water < Math.ceil(waterGoal * 0.4)) {
      lowWaterDays += 1;
    }
  }

  const carryoverCount = getUnfinishedCarryoverTasks(state, refToday).length;
  let riskPoints = 0;
  const signals = [];

  if (heavyMoodDays >= 3) {
    riskPoints += 48;
    signals.push(`${heavyMoodDays}/5 recent days felt heavy or stressed`);
  } else if (heavyMoodDays === 2) {
    riskPoints += 26;
    signals.push("2 recent days logged as tired/stressed");
  }

  if (carryoverCount >= 4) {
    riskPoints += 28;
    signals.push(`${carryoverCount} unfinished tasks piling up`);
  } else if (carryoverCount >= 2) {
    riskPoints += 14;
    signals.push(`${carryoverCount} carryover tasks pending`);
  }

  if (lowWaterDays >= 3 && trackedDays >= 3) {
    riskPoints += 20;
    signals.push("Low hydration streak over recent days");
  }

  const level = riskPoints >= 55 ? "high" : riskPoints >= 30 ? "moderate" : "low";
  const recommendation =
    level === "high"
      ? "Switch to gentle mode today: pick just 1 tiny must-do, drink water, and rest guilt-free."
      : level === "moderate"
        ? "Pace yourself — clear 1 small task and take a 5-minute breathing pause."
        : "Energy looks balanced! Great window to push your top focus ritual.";

  return { level, score: Math.min(100, riskPoints), signals, recommendation };
}

/**
 * 3. Habit Resilience, Weekday Pattern & Streak-Risk Intelligence.
 */
export function analyzeHabitIntelligence(state, refToday = todayKey(), now = new Date()) {
  const hour = now.getHours();
  const rawHabits = state.habits || [];
  if (!rawHabits.length) {
    return { habits: [], strongest: null, mostAtRisk: null, overallAdherence: 0 };
  }

  const evaluated = rawHabits.map((h) => {
    const st = computeHabitStats(h, refToday);
    const doneSet = new Set(h.completedDates || []);
    let hits30 = 0;
    const weekdayHits = [0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 30; i++) {
      const dk = addDays(refToday, -i);
      if (doneSet.has(dk)) {
        hits30 += 1;
        const dt = parseDateKey(dk);
        if (dt) weekdayHits[dt.getDay()] += 1;
      }
    }
    const resiliencePct = Math.round((hits30 / 30) * 100);
    let bestDayIdx = 0;
    for (let d = 1; d < 7; d++) {
      if (weekdayHits[d] > weekdayHits[bestDayIdx]) bestDayIdx = d;
    }

    let risk = "strong";
    if (!st.doneToday) {
      if (st.currentStreak >= 2 && hour >= 16) risk = "critical";
      else if (st.currentStreak >= 1) risk = "watch";
      else risk = "idle";
    }

    return {
      id: h.id,
      name: h.name,
      doneToday: st.doneToday,
      currentStreak: st.currentStreak,
      bestStreak: st.bestStreak,
      resiliencePct,
      bestWeekday: hits30 > 0 ? WEEKDAY_NAMES[bestDayIdx] : "—",
      risk,
    };
  });

  const strongest = [...evaluated].sort(
    (a, b) => b.currentStreak - a.currentStreak || b.resiliencePct - a.resiliencePct
  )[0];
  const mostAtRisk =
    evaluated
      .filter((x) => !x.doneToday)
      .sort((a, b) => b.currentStreak - a.currentStreak || b.resiliencePct - a.resiliencePct)[0] || null;
  const overallAdherence = Math.round(
    evaluated.reduce((acc, x) => acc + x.resiliencePct, 0) / evaluated.length
  );

  return { habits: evaluated, strongest, mostAtRisk, overallAdherence };
}

/**
 * 4. Goal Velocity & Required Daily Pace Forecaster.
 */
export function forecastGoalCompletion(state, refToday = todayKey()) {
  const sorted = sortGoals(state.goals || [], refToday);
  return sorted.map((g) => {
    if (g.completed) {
      return { ...g, status: "completed", requiredDailyPct: 0, daysLeft: null };
    }
    if (!g.deadline) {
      return { ...g, status: "open", requiredDailyPct: 0, daysLeft: null };
    }
    const daysLeft = diffDays(refToday, g.deadline);
    const remaining = Math.max(0, 100 - (Number(g.progress) || 0));
    if (daysLeft < 0) {
      return { ...g, status: "overdue", requiredDailyPct: remaining, daysLeft };
    }
    const denom = Math.max(1, daysLeft);
    const requiredDailyPct = Number((remaining / denom).toFixed(1));
    const status =
      requiredDailyPct > 12 ? "critical" : requiredDailyPct > 5 ? "needs-push" : "on-track";
    return { ...g, status, requiredDailyPct, daysLeft };
  });
}

/**
 * 5. Monthly LKR Financial Burn-Rate & End-of-Month Projection (integer-cent accurate).
 */
export function forecastMonthlyFinance(transactions = [], refToday = todayKey()) {
  const monthKey = refToday.slice(0, 7);
  const dt = parseDateKey(refToday);
  const dayOfMonth = dt ? Math.max(1, dt.getDate()) : 1;
  const daysInMonth = dt ? getMonthDateKeys(dt.getFullYear(), dt.getMonth()).length : 30;
  const fin = computeFinanceSummary(transactions, monthKey);

  const expCents = Math.round(fin.totalExpense * 100);
  const incCents = Math.round(fin.totalIncome * 100);
  const dailyBurnCents = Math.round(expCents / dayOfMonth);
  const projectedExpCents = Math.round((expCents / dayOfMonth) * daysInMonth);
  const projectedBalanceCents = incCents - projectedExpCents;

  const topCat = fin.categoryBreakdown?.[0] || null;
  const topCatSharePct = topCat ? topCat.share : 0;

  return {
    monthKey,
    dayOfMonth,
    daysInMonth,
    totalIncome: fin.totalIncome,
    totalExpense: fin.totalExpense,
    currentBalance: fin.balance,
    savingsRate: fin.savingsRate,
    dailyBurnRate: dailyBurnCents / 100,
    projectedMonthExpense: projectedExpCents / 100,
    projectedMonthBalance: projectedBalanceCents / 100,
    topCategory: topCat ? { name: topCat.category, amount: topCat.amount, sharePct: topCatSharePct } : null,
    heavyCategoryAlert: topCatSharePct >= 45 && fin.totalExpense > 0,
  };
}

/**
 * 6. Multi-Factor Weighted Smart Priority Action Queue (Top 3 ranked moves right now).
 */
export function computeSmartPriorityQueue(state, ui, now = new Date()) {
  const today = ui?.today || todayKey(now);
  const hour = now.getHours();
  const sum = getDaySummary(state, today, today);
  const burnout = detectBurnoutRisk(state, today);
  const habitIntel = analyzeHabitIntelligence(state, today, now);
  const goals = forecastGoalCompletion(state, today).filter((g) => !g.completed);
  const carryover = getUnfinishedCarryoverTasks(state, today);
  const dueRems = getDueReminders(state.reminders || [], now.getTime());
  const waterGoal = Number(state.profile?.waterGoal) || 8;

  const actions = [];

  if (dueRems.length > 0) {
    actions.push({
      id: `rem_${dueRems[0].id}`,
      score: 100,
      tag: "Due Now",
      title: dueRems[0].text,
      reason: "Scheduled reminder bell is ringing",
      actionLabel: "Open Reminders",
      actionType: "navigate",
      target: "Reminders",
    });
  }

  if (burnout.level === "high") {
    actions.push({
      id: "burnout_care",
      score: 94,
      tag: "Energy Shield",
      title: "Take a 2-minute gentle reset",
      reason: burnout.signals[0] || "Heavy stress detected recently",
      actionLabel: "Check Mood",
      actionType: "navigate",
      target: "Mood",
    });
  }

  if (!state.routine || state.routine.length === 0) {
    actions.push({
      id: "build_tt",
      score: 92,
      tag: "Setup",
      title: "Build your 2027 Daily Timetable",
      reason: "1-tap templates unlock smart daily tracking",
      actionLabel: "Build Timetable",
      actionType: "open-timetable",
      target: "Home",
    });
  }

  if (habitIntel.mostAtRisk && habitIntel.mostAtRisk.currentStreak >= 1) {
    const isCritical = habitIntel.mostAtRisk.risk === "critical";
    actions.push({
      id: `habit_${habitIntel.mostAtRisk.id}`,
      score: isCritical ? 91 : 74,
      tag: isCritical ? "Streak at Risk" : "Habit",
      title: `Keep "${habitIntel.mostAtRisk.name}" (${habitIntel.mostAtRisk.currentStreak}d)`,
      reason: isCritical ? "Protect streak before midnight" : "Lock in today's habit win",
      actionLabel: "Check Off",
      actionType: "toggle-habit",
      target: "Habits",
      targetId: habitIntel.mostAtRisk.id,
    });
  }

  const nextRoutine = sum.routineTasks.find((t) => !t.done);
  if (nextRoutine) {
    actions.push({
      id: `rt_${nextRoutine.id}`,
      score: 84,
      tag: nextRoutine.time || "Next Ritual",
      title: nextRoutine.task,
      reason: `${sum.completed}/${sum.total} rituals finished today`,
      actionLabel: "Check Off",
      actionType: "toggle-routine",
      target: "Home",
      targetId: nextRoutine.id,
    });
  }

  if (carryover.length > 0) {
    actions.push({
      id: "carryover",
      score: 80,
      tag: "Carryover",
      title: `Pull ${carryover.length} unfinished task${carryover.length === 1 ? "" : "s"} to today`,
      reason: "Close open loops from earlier days",
      actionLabel: "Bring to Today",
      actionType: "bring-carryover",
      target: "Home",
    });
  }

  const expectedWater =
    hour >= 18 ? Math.ceil(waterGoal * 0.75) : hour >= 13 ? Math.ceil(waterGoal * 0.5) : 2;
  if (sum.water < expectedWater) {
    actions.push({
      id: "water",
      score: hour >= 16 ? 78 : 66,
      tag: "Hydration",
      title: `Drink glass ${sum.water + 1} of ${waterGoal}`,
      reason: `Behind pace (${sum.water}/${waterGoal} today)`,
      actionLabel: "+1 Water",
      actionType: "add-water",
      target: "Home",
    });
  }

  const urgentGoal = goals.find((g) => g.status === "overdue" || g.status === "critical" || g.status === "needs-push");
  if (urgentGoal) {
    actions.push({
      id: `goal_${urgentGoal.id}`,
      score: urgentGoal.status === "overdue" ? 88 : 72,
      tag: urgentGoal.status === "overdue" ? "Overdue Goal" : "Goal Pace",
      title: urgentGoal.title,
      reason:
        urgentGoal.status === "overdue"
          ? `${urgentGoal.progress}% done · needs deadline refresh`
          : `Needs ~${urgentGoal.requiredDailyPct}%/day (${urgentGoal.daysLeft}d left)`,
      actionLabel: "Open Goals",
      actionType: "navigate",
      target: "Goals",
    });
  }

  if (hour >= 18 && !sum.mood) {
    actions.push({
      id: "evening_mood",
      score: 68,
      tag: "Check-in",
      title: "Log tonight's mood & reflection",
      reason: "Keeps your emotional radar accurate",
      actionLabel: "Log Mood",
      actionType: "navigate",
      target: "Mood",
    });
  }

  if (!actions.length) {
    actions.push({
      id: "all_clear",
      score: 50,
      tag: "All Clear",
      title: "Every priority is handled today!",
      reason: "Rest, read, or review your Insights",
      actionLabel: "View Insights",
      actionType: "navigate",
      target: "Progress",
    });
  }

  return actions.sort((a, b) => b.score - a.score).slice(0, 3);
}

/**
 * Unified Intelligence Snapshot consumed by Home, Insights & Luka's Brain.
 */
export function computeFullIntelligenceSnapshot(state, ui, now = new Date()) {
  const today = ui?.today || todayKey(now);
  return {
    momentum: computeMomentumIndex(state, today),
    burnout: detectBurnoutRisk(state, today),
    habits: analyzeHabitIntelligence(state, today, now),
    goals: forecastGoalCompletion(state, today),
    finance: forecastMonthlyFinance(state.transactions || [], today),
    priorityQueue: computeSmartPriorityQueue(state, ui, now),
  };
}
