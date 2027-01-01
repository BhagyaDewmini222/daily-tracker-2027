/**
 * Mina's Self-Thinking Familiar Brain + Smart Proactive Notification Evaluator.
 * - Strictly 1–2 short, snappy, witty, girl-friendly sentences (ZERO long paragraphs!).
 * - Blends Funny, Jokey, Emotional, and Never-Give-Up bestie witch-cat energy.
 * - Includes emotion tags (`giggle`, `comfort`, `bothering`, `friendly`, `purring`) to drive Mina's live animations.
 */

import {
  computeFinanceSummary,
  computeHabitStats,
  decideNextAction,
  getDaySummary,
  getDueReminders,
  getUnfinishedCarryoverTasks,
  sortGoals,
} from "./algorithms.js";
import { diffDays, todayKey } from "../utils/date.js";
import { formatLKR } from "../utils/format.js";

const SHORT_JOKES_AND_IDEAS = [
  {
    id: "joke_main_char",
    emotion: "giggle",
    text: "Main character check! Fix your posture, sip water, and look mysteriously iconic. ✨",
  },
  {
    id: "joke_iced_coffee",
    emotion: "giggle",
    text: "Iced coffee is a personality trait, not a hydration plan. Go sip one glass of water, queen! 💧",
  },
  {
    id: "idea_2min",
    emotion: "friendly",
    text: "Stuck? Do just 2 tiny minutes of one task. Starting is the hardest spell — then you're unstoppable! ⚡",
  },
  {
    id: "joke_dramatic",
    emotion: "giggle",
    text: "I'm a black cat — crossing my path means extra good luck and zero bad vibes today. 🐈‍⬛💜",
  },
  {
    id: "emotional_bestie",
    emotion: "comfort",
    text: "Quick reminder: you're doing way better than your overthinking brain says. Mina is proud of you! 💜",
  },
  {
    id: "joke_shopping",
    emotion: "giggle",
    text: "My toxic trait is supporting your dreams and judging impulse snacks at the same time. 😼",
  },
  {
    id: "never_quit_1",
    emotion: "friendly",
    text: "Tired? Rest for 5 minutes, never quit. Icons don't fold on tough days! 🔥",
  },
  {
    id: "idea_sprint",
    emotion: "friendly",
    text: "Wanna race? Do 15 focused minutes while I guard the door from distractions! ⏳🐾",
  },
  {
    id: "joke_hair",
    emotion: "giggle",
    text: "Honestly, my fur looks immaculate today and your energy matches. Let's tick one box! ✨",
  },
  {
    id: "emotional_never_alone",
    emotion: "comfort",
    text: "Even on quiet, messy days, small steps still count. Mina's never leaving your side! 🌙",
  },
  {
    id: "joke_alarm",
    emotion: "giggle",
    text: "If you ignore your timetable, I'm singing opera at 3 AM. Just saying! 🎤😼",
  },
  {
    id: "never_quit_2",
    emotion: "friendly",
    text: "You didn't come this far just to stop now. One tiny win right now — go get it! 👑",
  },
];

const BOTHER_LINES = [
  "Hellooo?! Ignoring Mina?! Rub my head right now or I'm knocking your lip balm off the table! 😼🐾",
  "Excuse me, princess! Zero head pats?! Pet me right now before I get extra dramatic! 😾💜",
  "*paws your screen* Catch me and rub my ears! One pet and I'll be an angel again! 🐾",
  "Still ignoring me?! I have 9 lives and zero chill — PET MINA!! 👀✨",
];

const PET_RESPONSES = [
  "Prrrrrr… right behind the ears! Okay bestie, all is forgiven — love you! 💜✨",
  "*happy purrs* Hehe, magic hands! Mina's 100% friendly and cheering for you again! 🐾",
  "Mrrrrow~ 💜 Best pets ever! Now let's go slay 2027 together, queen!",
  "Prrrrr… okay you definitely charmed me! Never give up — I've got your back! ✨",
];

const BEAST_RAMPAGE_LINES = [
  "ROAAAR!! Ignored me for 1 whole minute?! I'm EATING your widgets!! Pet me to calm me down!! 🔥😈",
  "*CRUNCH NOM NOM* Delicious card!! Keep ignoring Mina and nothing survives!! 🐾🔥",
  "TOO LATE, QUEEN!! Giant Chaos Mina unleashed — rub my head 5 times to shrink me!! 😈⚡",
  "*SLASH!!* One minute without head pats?! Your UI tastes like spicy salmon!! 😼🔥",
];

const BEAST_CALMING_LINES = [
  "GRRRR— hey! Stop rubbing behind my ears… that's cheating!!",
  "HISS— wait… okay that actually feels kinda good… keep petting!!",
  "Mrrr-grrr… my claws are shrinking!! Don't stop now, bestie!!",
  "Prrr-growl… ONE more pet and I'll spit all your cards right back!!",
];

const BEAST_TAMED_LINE =
  "Prrrrrr… okay I'm tiny and sweet again! Every card is magically restored — love you, queen! 💜✨";

export function generateMinaBeastLine(step = 0) {
  return BEAST_RAMPAGE_LINES[Math.abs(step) % BEAST_RAMPAGE_LINES.length];
}

export function generateMinaBeastCalmLine(petsDone = 1, petsNeeded = 5) {
  if (petsDone >= petsNeeded) return BEAST_TAMED_LINE;
  const line = BEAST_CALMING_LINES[Math.min(BEAST_CALMING_LINES.length - 1, Math.max(0, petsDone - 1))];
  return `${line} (${petsDone}/${petsNeeded} 🐾)`;
}

function pickUnseen(pool, recentIds = []) {
  const fresh = pool.filter((item) => !recentIds.includes(item.id));
  const list = fresh.length ? fresh : pool;
  return list[Math.floor(Math.random() * list.length)];
}

/**
 * Generates a short (1–2 sentence) autonomous Mina thought after 4 seconds of user idle time.
 */
export function generateMinaIdleThought(state, ui, memory = { recentIds: [], turnCount: 0 }, now = new Date()) {
  const today = ui?.today || todayKey(now);
  const summary = getDaySummary(state, today, today);
  const decision = decideNextAction(state, ui);
  const hour = now.getHours();
  const waterGoal = Number(state.profile?.waterGoal) || 8;
  const recent = memory.recentIds || [];

  const contextCandidates = [];

  if (!state.routine || state.routine.length === 0) {
    contextCandidates.push({
      id: "ctx_empty_tt",
      emotion: "giggle",
      text: "Your timetable is emptier than my treat bowl! Tap below and let's build a cute schedule. 🐾",
      decision,
    });
  }

  const expectedWater =
    hour >= 19 ? Math.ceil(waterGoal * 0.75) : hour >= 14 ? Math.ceil(waterGoal * 0.5) : hour >= 11 ? 2 : 0;
  if (expectedWater > 0 && summary.water < expectedWater) {
    contextCandidates.push({
      id: "ctx_water_lag",
      emotion: "giggle",
      text: `Hydration police! Only ${summary.water}/${waterGoal} glasses — go sip some water for glowing skin! 💧`,
      decision: {
        priority: "water",
        title: `Drink glass ${summary.water + 1} of ${waterGoal}`,
        actionLabel: "+1 Water",
        actionType: "add-water",
        target: "Home",
      },
    });
  }

  if (hour >= 17 && (state.habits || []).length > 0) {
    const atRisk = state.habits
      .map((h) => ({ h, st: computeHabitStats(h, today) }))
      .find(({ st }) => !st.doneToday && st.currentStreak >= 1);
    if (atRisk) {
      contextCandidates.push({
        id: `ctx_streak_${atRisk.h.id}`,
        emotion: "friendly",
        text: `Save your ${atRisk.st.currentStreak}-day "${atRisk.h.name}" streak tonight! Don't let it slip! 🔥`,
        decision: {
          priority: "habit",
          title: atRisk.h.name,
          actionLabel: "Save Streak",
          actionType: "navigate",
          target: "Habits",
        },
      });
    }
  }

  if (summary.mood && /(Sad|Stressed|Tired)/.test(summary.mood)) {
    contextCandidates.push({
      id: "ctx_mood_care",
      emotion: "comfort",
      text: "Deep breath, bestie — stormy days always pass. Mina's right here cheering for you! 💜",
      decision,
    });
  }

  const carryover = getUnfinishedCarryoverTasks(state, today);
  if (carryover.length > 0) {
    contextCandidates.push({
      id: "ctx_carryover",
      emotion: "friendly",
      text: `${carryover.length} unfinished task${carryover.length === 1 ? "" : "s"} from earlier! Want me to pull them to today?`,
      decision: {
        priority: "carryover",
        title: "Bring carryover tasks",
        actionLabel: "Bring to Today",
        actionType: "bring-carryover",
        target: "Home",
      },
    });
  }

  if (hour >= 22 || hour < 4) {
    contextCandidates.push({
      id: "ctx_night_owl",
      emotion: "comfort",
      text: "Still awake, night owl? Even witch icons need beauty sleep — wrap up gently! 🌙",
      decision: null,
    });
  }

  const preferContext = contextCandidates.length > 0 && memory.turnCount % 2 === 0;
  if (preferContext) {
    return pickUnseen(contextCandidates, recent);
  }

  const joke = pickUnseen(SHORT_JOKES_AND_IDEAS, recent);
  return {
    ...joke,
    decision: decision.priority !== "complete" ? decision : null,
  };
}

export function generateMinaBotherLine(ignoredCount = 2) {
  const idx = Math.max(0, ignoredCount - 2) % BOTHER_LINES.length;
  return BOTHER_LINES[idx];
}

export function generateMinaPetResponse(affection = 5) {
  return PET_RESPONSES[affection % PET_RESPONSES.length];
}

/**
 * Interactive local self-thinking responder (concise 1–2 sentences!).
 */
export function askMinaBrain(question, state, ui) {
  const q = String(question || "").trim().toLowerCase();
  const today = ui?.today || todayKey();
  const summary = getDaySummary(state, today, today);
  const decision = decideNextAction(state, ui);
  const finance = computeFinanceSummary(state.transactions, today.slice(0, 7));
  const goals = sortGoals(state.goals || [], today).filter((g) => !g.completed);

  if (!q) {
    return {
      reply: "Ask me for a joke, your next move, or a quick pep talk — Mina's all ears! 🐾",
      decision,
    };
  }

  if (/(sad|stress|tired|anxious|cry|burnout|overwhelm|hard|give up|quit|lonely)/.test(q)) {
    return {
      reply: "Hey, breathe with me for 3 seconds — you are NOT alone. Take one tiny step, never give up! 💜",
      decision: {
        priority: "mood",
        title: "Check in with your Mood",
        actionLabel: "Log Mood",
        actionType: "navigate",
        target: "Mood",
      },
    };
  }

  if (/(money|budget|lkr|rupee|spend|expense|income|save|wallet)/.test(q)) {
    return {
      reply: `This month's balance is ${formatLKR(finance.balance)} (${finance.savingsRate}% saved). Smart queens track every rupee! 💸`,
      decision: {
        priority: "money",
        title: "Open Money Tracker",
        actionLabel: "Open Money",
        actionType: "navigate",
        target: "Money",
      },
    };
  }

  if (/(joke|funny|laugh|bored|roast)/.test(q)) {
    const jokes = SHORT_JOKES_AND_IDEAS.filter((x) => x.emotion === "giggle");
    return { reply: jokes[Math.floor(Math.random() * jokes.length)].text, decision: null };
  }

  if (/(goal|study|exam|plan|timetable|schedule|focus)/.test(q)) {
    const gHint = goals[0] ? `Goal "${goals[0].title}" is at ${goals[0].progress}%. ` : "";
    return {
      reply: `${gHint}Your best move right now: ${decision.title}. Go crush 15 minutes! ⚡`,
      decision,
    };
  }

  if (/(water|drink|habit|streak)/.test(q)) {
    return {
      reply: `You're at ${summary.water}/${state.profile?.waterGoal || 8} glasses of water today. Sip up and protect those streaks! 💧🔥`,
      decision,
    };
  }

  return {
    reply: `You're ${summary.percent}% done today — next best move: "${decision.title}". You've totally got this! ✨`,
    decision,
  };
}

/* -------------------------------------------------------------------------- */
/*  Customized Friendly & Funny Live Smart Notifications Evaluator            */
/* -------------------------------------------------------------------------- */

export function evaluateLiveNotifications(state, ui, now = new Date(), sentKeys = new Set()) {
  const prefs = state.profile?.notifications || {
    enabled: true,
    hydrationNudges: true,
    streakGuard: true,
    eveningCheckin: true,
    goalAlerts: true,
  };
  if (prefs.enabled === false) return [];

  const today = ui?.today || todayKey(now);
  const hour = now.getHours();
  const summary = getDaySummary(state, today, today);
  const waterGoal = Number(state.profile?.waterGoal) || 8;
  const triggered = [];

  const dueReminders = getDueReminders(state.reminders || [], now.getTime());
  for (const rem of dueReminders) {
    const key = `rem:${rem.id}`;
    if (sentKeys.has(key)) continue;
    triggered.push({
      key,
      kind: "reminder",
      id: rem.id,
      title: "Mina Reminder Bell! 🐾",
      body: `Don't make me hiss — it's time for: ${rem.text}!`,
      actionLabel: "Mark Done",
      actionType: "rem-done",
      targetId: rem.id,
    });
  }

  if (prefs.hydrationNudges !== false) {
    const slot = hour >= 18 ? "eve" : hour >= 14 ? "aft" : hour >= 11 ? "mid" : null;
    const minExpected =
      slot === "eve" ? Math.ceil(waterGoal * 0.75) : slot === "aft" ? Math.ceil(waterGoal * 0.5) : 2;
    if (slot && summary.water < minExpected) {
      const key = `water:${today}:${slot}`;
      if (!sentKeys.has(key)) {
        triggered.push({
          key,
          kind: "water",
          title: "Hydration Check 💧",
          body: `Only ${summary.water}/${waterGoal} glasses! Even a cat who hates water says go take a sip!`,
          actionLabel: "+1 Glass",
          actionType: "add-water",
        });
      }
    }
  }

  if (prefs.streakGuard !== false && hour >= 18) {
    for (const h of state.habits || []) {
      const st = computeHabitStats(h, today);
      if (!st.doneToday && st.currentStreak >= 1) {
        const key = `streak:${today}:${h.id}`;
        if (!sentKeys.has(key)) {
          triggered.push({
            key,
            kind: "streak",
            title: `Save your ${st.currentStreak}-day streak! 🔥`,
            body: `"${h.name}" isn't ticked yet — finish it before midnight, legend!`,
            actionLabel: "Check Off",
            actionType: "toggle-habit",
            targetId: h.id,
          });
          break;
        }
      }
    }
  }

  if (prefs.goalAlerts !== false) {
    for (const g of state.goals || []) {
      if (g.completed || !g.deadline) continue;
      const dLeft = diffDays(today, g.deadline);
      if (dLeft >= 0 && dLeft <= 1) {
        const key = `goal:${today}:${g.id}`;
        if (!sentKeys.has(key)) {
          triggered.push({
            key,
            kind: "goal",
            title: dLeft === 0 ? "Goal Due Today! 🎯" : "Goal Due Tomorrow! 🎯",
            body: `"${g.title}" is at ${g.progress}%. Never give up — one more push!`,
            actionLabel: "Open Goals",
            actionType: "navigate",
            target: "Goals",
          });
          break;
        }
      }
    }
  }

  if (prefs.eveningCheckin !== false && hour >= 19 && !summary.mood && !summary.reflection.trim()) {
    const key = `evening:${today}`;
    if (!sentKeys.has(key)) {
      triggered.push({
        key,
        kind: "checkin",
        title: "Moonlight Check-in 🌙",
        body: "How's your heart tonight? Tap a mood face or write 2 lines in your Journal!",
        actionLabel: "Log Mood",
        actionType: "navigate",
        target: "Mood",
      });
    }
  }

  return triggered;
}
