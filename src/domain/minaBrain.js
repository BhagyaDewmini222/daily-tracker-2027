/**
 * Luka's Self-Thinking Familiar Brain + Smart Proactive Notification Evaluator.
 * - Strictly 1–2 short, snappy, witty, girl-friendly sentences (ZERO long paragraphs!).
 * - Context-intelligent: reads your real timetable, next unfinished block, Arcane Score,
 *   XP Level, active & at-risk habit streaks, closest goal deadline, LKR spending breakdown,
 *   hydration progress, mood, time of day, and active page.
 * - Blends Funny, Jokey, Emotional, and Never-Give-Up bestie witch-cat energy.
 */

import {
  computeArcaneScore,
  computeFinanceSummary,
  computeHabitStats,
  computeUserLevel,
  decideNextAction,
  getDaySummary,
  getDueReminders,
  getUnfinishedCarryoverTasks,
  sortGoals,
} from "./algorithms.js";
import { computeFullIntelligenceSnapshot } from "./intelligence.js";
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
    text: "Iced coffee is a vibe, not a hydration plan. Go sip one glass of water, queen! 💧",
  },
  {
    id: "idea_2min",
    emotion: "friendly",
    text: "Stuck? Do just 2 tiny minutes of one task — starting breaks the spell, then you fly! ⚡",
  },
  {
    id: "joke_dramatic",
    emotion: "giggle",
    text: "I'm a black cat — crossing my path means extra luck and zero bad vibes today. 🐈‍⬛💜",
  },
  {
    id: "emotional_bestie",
    emotion: "comfort",
    text: "Quick truth: you're doing way better than your overthinking brain says. Luka is proud of you! 💜",
  },
  {
    id: "joke_shopping",
    emotion: "giggle",
    text: "My toxic trait is cheering your dreams and judging impulse snacks at the exact same time. 😼",
  },
  {
    id: "never_quit_1",
    emotion: "friendly",
    text: "Tired? Rest for 5 minutes, never quit. Icons don't fold on tough days! 🔥",
  },
  {
    id: "idea_sprint",
    emotion: "friendly",
    text: "Wanna race? Do 15 focused minutes while Luka guards the door from distractions! ⏳🐾",
  },
  {
    id: "joke_hair",
    emotion: "giggle",
    text: "Honestly, my fur looks immaculate today and your energy matches. Let's tick one box! ✨",
  },
  {
    id: "emotional_never_alone",
    emotion: "comfort",
    text: "Even on quiet, messy days, small steps still count. Luka's never leaving your side! 🌙",
  },
  {
    id: "joke_alarm",
    emotion: "giggle",
    text: "If you ghost your timetable, Luka is singing opera at 3 AM. Just saying! 🎤😼",
  },
  {
    id: "never_quit_2",
    emotion: "friendly",
    text: "You didn't come this far just to stop now. One tiny win right now — go claim it! 👑",
  },
  {
    id: "idea_breathe",
    emotion: "comfort",
    text: "Drop your shoulders, unclench your jaw, take one deep breath. Okay — now slay! 💜",
  },
  {
    id: "joke_paws",
    emotion: "giggle",
    text: "If I had thumbs I'd finish your checklist for you… okay maybe I'd just order salmon first. 🐟",
  },
];

const BOTHER_LINES = [
  "Hellooo?! Ignoring Luka?! Rub my head right now or I'm knocking your lip balm off the table! 😼🐾",
  "Excuse me, princess! Zero head pats?! Pet Luka right now before I get extra dramatic! 😾💜",
  "*paws your screen* Catch me and rub my ears! One pet and Luka turns back into an angel! 🐾",
  "Still ignoring me?! I have 9 lives and zero chill — PET LUKA!! 👀✨",
];

const PET_RESPONSES = [
  "Prrrrrr… right behind the ears! Okay bestie, all is forgiven — Luka adores you! 💜✨",
  "*happy purrs* Hehe, magic hands! Luka's 100% friendly and cheering for you again! 🐾",
  "Mrrrrow~ 💜 Best pets ever! Now let's go slay 2027 together, queen!",
  "Prrrrr… okay you definitely charmed me! Never give up — Luka's got your back! ✨",
];

const BEAST_RAMPAGE_LINES = [
  "ROAAAR!! Ignored Luka for 1 whole minute?! I'm EATING your widgets!! Pet me to calm me down!! 🔥😈",
  "*CRUNCH NOM NOM* Delicious card!! Keep ignoring Luka and nothing survives!! 🐾🔥",
  "TOO LATE, QUEEN!! Giant Chaos Luka unleashed — rub my head 5 times to shrink me!! 😈⚡",
  "*SLASH!!* One minute without head pats?! Your UI tastes like spicy salmon!! 😼🔥",
];

const BEAST_CALMING_LINES = [
  "GRRRR— hey! Stop rubbing behind my ears… that's cheating!!",
  "HISS— wait… okay that actually feels kinda good… keep petting!!",
  "Mrrr-grrr… my claws are shrinking!! Don't stop now, bestie!!",
  "Prrr-growl… ONE more pet and Luka will spit all your cards right back!!",
];

const BEAST_TAMED_LINE =
  "Prrrrrr… okay Luka's tiny and sweet again! Every card is magically restored — love you, queen! 💜✨";

function pickUnseen(pool, recentIds = []) {
  const fresh = pool.filter((item) => !recentIds.includes(item.id));
  const list = fresh.length ? fresh : pool;
  return list[Math.floor(Math.random() * list.length)];
}

export function generateLukaBeastLine(step = 0) {
  return BEAST_RAMPAGE_LINES[Math.abs(step) % BEAST_RAMPAGE_LINES.length];
}

export function generateLukaBeastCalmLine(petsDone = 1, petsNeeded = 5) {
  if (petsDone >= petsNeeded) return BEAST_TAMED_LINE;
  const line = BEAST_CALMING_LINES[Math.min(BEAST_CALMING_LINES.length - 1, Math.max(0, petsDone - 1))];
  return `${line} (${petsDone}/${petsNeeded} 🐾)`;
}

/**
 * Generates a smart, context-aware short (1–2 sentence) autonomous Luka thought after 4s idle.
 */
export function generateLukaIdleThought(state, ui, memory = { recentIds: [], turnCount: 0 }, now = new Date()) {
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
      text: "Your timetable is emptier than Luka's treat bowl! Tap below and let's build a cute schedule. 🐾",
      decision,
    });
  } else {
    const nextBlock = summary.routineTasks.find((r) => !r.done);
    if (nextBlock) {
      contextCandidates.push({
        id: `ctx_next_block_${nextBlock.id}`,
        emotion: "friendly",
        text: `Next ritual waiting: ${nextBlock.time ? `${nextBlock.time} · ` : ""}"${nextBlock.task}". Crush 5 mins and feel unstoppable! ⚡`,
        decision: {
          priority: "task",
          title: nextBlock.task,
          actionLabel: "View Timetable",
          actionType: "scroll-checklist",
          target: "Home",
        },
      });
    }
  }

  const expectedWater =
    hour >= 19 ? Math.ceil(waterGoal * 0.75) : hour >= 14 ? Math.ceil(waterGoal * 0.5) : hour >= 11 ? 2 : 0;
  if (expectedWater > 0 && summary.water < expectedWater) {
    contextCandidates.push({
      id: "ctx_water_lag",
      emotion: "giggle",
      text: `Hydration police! Only ${summary.water}/${waterGoal} glasses — go sip water for glowing skin! 💧`,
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
      text: "Deep breath, bestie — stormy days always pass. Luka's right here cheering for you! 💜",
      decision,
    });
  }

  const carryover = getUnfinishedCarryoverTasks(state, today);
  if (carryover.length > 0) {
    contextCandidates.push({
      id: "ctx_carryover",
      emotion: "friendly",
      text: `${carryover.length} unfinished task${carryover.length === 1 ? "" : "s"} from earlier! Want Luka to pull them to today?`,
      decision: {
        priority: "carryover",
        title: "Bring carryover tasks",
        actionLabel: "Bring to Today",
        actionType: "bring-carryover",
        target: "Home",
      },
    });
  }

  const nextGoal = sortGoals(state.goals || [], today).find((g) => !g.completed && g.deadline);
  if (nextGoal) {
    const daysLeft = diffDays(today, nextGoal.deadline);
    if (daysLeft >= 0 && daysLeft <= 3) {
      contextCandidates.push({
        id: `ctx_goal_${nextGoal.id}`,
        emotion: "friendly",
        text: `"${nextGoal.title}" is ${daysLeft === 0 ? "due TODAY" : `${daysLeft}d away`} (${nextGoal.progress}%)! One small push right now! 🎯`,
        decision: {
          priority: "goal",
          title: nextGoal.title,
          actionLabel: "Open Goals",
          actionType: "navigate",
          target: "Goals",
        },
      });
    }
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

export function generateLukaBotherLine(ignoredCount = 2) {
  const idx = Math.max(0, ignoredCount - 2) % BOTHER_LINES.length;
  return BOTHER_LINES[idx];
}

export function generateLukaPetResponse(affection = 5) {
  return PET_RESPONSES[affection % PET_RESPONSES.length];
}

/**
 * Upgraded Intelligent Local Familiar Brain (strictly concise 1–2 sentences + smart action!).
 */
export function askLukaBrain(question, state, ui, now = new Date()) {
  const q = String(question || "").trim().toLowerCase();
  const today = ui?.today || todayKey(now);
  const summary = getDaySummary(state, today, today);
  const decision = decideNextAction(state, ui);
  const finance = computeFinanceSummary(state.transactions, today.slice(0, 7));
  const goals = sortGoals(state.goals || [], today).filter((g) => !g.completed);
  const arcane = computeArcaneScore(state, today, today);
  const lvl = computeUserLevel(state);
  const intel = computeFullIntelligenceSnapshot(state, ui, now);
  const waterGoal = Number(state.profile?.waterGoal) || 8;
  const nextRoutine = summary.routineTasks.find((t) => !t.done);
  const unfinishedQuick = summary.quickTasks.find((t) => !t.done);

  if (!q) {
    return {
      reply: "Ask Luka for your momentum, forecast, next task, budget, or a joke — I'm all ears! 🐾",
      decision,
    };
  }

  if (/(momentum|analy[sz]e|insight|week|trend|grade|report)/.test(q)) {
    const m = intel.momentum;
    const trendWord = m.trend === "rising" ? `rising +${m.trendDelta}%` : m.trend === "dip" ? `dipping ${m.trendDelta}%` : "steady";
    return {
      reply: `14-day Momentum: Grade ${m.grade} (${m.momentumScore}/100, ${trendWord})! Energy Shield: ${intel.burnout.level} risk. ✨`,
      decision: { priority: "progress", title: "Open Predictive Insights", actionLabel: "Open Insights", actionType: "navigate", target: "Progress" },
    };
  }

  if (/(forecast|project|burn rate|end of month)/.test(q)) {
    const f = intel.finance;
    return {
      reply: `At ${formatLKR(f.dailyBurnRate)}/day spend, projected month-end balance is ${formatLKR(f.projectedMonthBalance)}! 💸`,
      decision: { priority: "money", title: "Open Money Forecast", actionLabel: "Open Money", actionType: "navigate", target: "Money" },
    };
  }

  if (/(priority|smart move|best move|what should)/.test(q)) {
    const top = intel.priorityQueue[0];
    return {
      reply: `Top smart priority (${top.tag}): "${top.title}" — ${top.reason}! ⚡`,
      decision: top,
    };
  }

  if (/^(hi|hey|hello|yo|meow|luka|who are you|good morning|good night)/.test(q)) {
    const name = state.profile?.name || "queen";
    return {
      reply: `Meow ${name}! I'm Luka — you're Level ${lvl.level} with an Arcane Score of ${arcane.score}/100 today! ✨`,
      decision,
    };
  }

  if (/^(hi|hey|hello|heyy|yo|sup|good morning|good afternoon|good evening|good night|gm|gn)\b/.test(q)) {
    return {
      reply: "Heyy bestie! 🐾 Luka is awake, purring, and ready to chat or run your whole day — what's on your mind? ✨",
      decision: null,
    };
  }

  if (/(how are you|are you good|are you okay|how r u|how's it going|you good|doing good)/.test(q)) {
    return {
      reply: "Meow! I'm feeling 10/10 witchy and dramatic today — how are YOU really doing, queen? 💜🐾",
      decision: null,
    };
  }

  if (/(what can you do|who are you|help me|your features|what do you do)/.test(q)) {
    return {
      reply:
        "I'm Luka, your black-cat AI companion! Chat with me about anything (study, advice, Spoken English, jokes) OR tell me to build/edit your timetable, add tasks, habits, goals, LKR expenses, reminders, mood, or open any screen! 🐾✨",
      decision: null,
    };
  }

  if (/(thank you|thanks|thx|love you|good cat|good boy|cute)/.test(q)) {
    return {
      reply: "Prrrrrr… stop, you're making my whiskers blush! Always got your back, queen! 💜🐾",
      decision: null,
    };
  }

  if (/(sad|stress|tired|anxious|cry|burnout|overwhelm|hard|give up|quit|lonely|scared|fail|depress)/.test(q)) {
    return {
      reply: "Hey, breathe in 4s and out 6s with Luka — you are NOT alone. Take one tiny step, never give up! 💜",
      decision: {
        priority: "mood",
        title: "Check in with your Mood",
        actionLabel: "Log Mood",
        actionType: "navigate",
        target: "Mood",
      },
    };
  }

  if (/(score|progress|level|xp|stat|how am i|doing)/.test(q)) {
    const left = Math.max(0, summary.total - summary.completed);
    return {
      reply: `Arcane Score ${arcane.score}/100 · Level ${lvl.level} (${lvl.xp} XP) · ${summary.percent}% done today (${left} left)! 🔥`,
      decision: {
        priority: "progress",
        title: "View Weekly Insights",
        actionLabel: "Open Insights",
        actionType: "navigate",
        target: "Progress",
      },
    };
  }

  if (/(money|budget|lkr|rupee|spend|expense|income|save|wallet|rich)/.test(q)) {
    const topCat = finance.categoryBreakdown?.[0];
    const catHint = topCat ? ` Top spend: ${topCat.category} (${topCat.share}%).` : "";
    return {
      reply: `Monthly balance: ${formatLKR(finance.balance)} (${finance.savingsRate}% saved).${catHint} Smart queens track every rupee! 💸`,
      decision: {
        priority: "money",
        title: "Open Money Tracker",
        actionLabel: "Open Money",
        actionType: "navigate",
        target: "Money",
      },
    };
  }

  if (/(joke|funny|laugh|bored|roast|tea)/.test(q)) {
    const jokes = SHORT_JOKES_AND_IDEAS.filter((x) => x.emotion === "giggle");
    return { reply: jokes[Math.floor(Math.random() * jokes.length)].text, decision: null };
  }

  if (/(habit|streak)/.test(q)) {
    const stats = (state.habits || []).map((h) => ({ h, st: computeHabitStats(h, today) }));
    const atRisk = stats.find(({ st }) => !st.doneToday && st.currentStreak >= 1);
    if (atRisk) {
      return {
        reply: `Guard your ${atRisk.st.currentStreak}-day "${atRisk.h.name}" streak tonight — tap Habits to lock it in! 🔥`,
        decision: { priority: "habit", title: atRisk.h.name, actionLabel: "Open Habits", actionType: "navigate", target: "Habits" },
      };
    }
    const best = stats.sort((a, b) => b.st.currentStreak - a.st.currentStreak)[0];
    return {
      reply: best
        ? `Best streak: ${best.st.currentStreak} days on "${best.h.name}"! Keep stacking those wins! 🔥`
        : "No habits added yet — add 1 tiny daily ritual in Habits and watch your streak glow! ✨",
      decision: { priority: "habit", title: "Open Habits", actionLabel: "Open Habits", actionType: "navigate", target: "Habits" },
    };
  }

  if (/(water|drink|hydrat|thirst)/.test(q)) {
    const left = Math.max(0, waterGoal - summary.water);
    return {
      reply: left > 0
        ? `You're at ${summary.water}/${waterGoal} glasses (${left} to go). Take a sip right now — Luka is watching! 💧`
        : `Hydration goal smashed (${summary.water}/${waterGoal})!! Glowing-skin icon unlocked! 💧✨`,
      decision: left > 0 ? { priority: "water", title: "Drink water", actionLabel: "+1 Water", actionType: "add-water", target: "Home" } : null,
    };
  }

  if (/(goal|dream|target|deadline)/.test(q)) {
    const g = goals[0];
    if (g) {
      const dLeft = g.deadline ? diffDays(today, g.deadline) : null;
      const dueStr = dLeft !== null && dLeft >= 0 ? ` (${dLeft === 0 ? "due today" : `${dLeft}d left`})` : "";
      return {
        reply: `Top goal: "${g.title}" at ${g.progress}%${dueStr}. Push it +10% today — never give up! 🎯`,
        decision: { priority: "goal", title: g.title, actionLabel: "Open Goals", actionType: "navigate", target: "Goals" },
      };
    }
    return {
      reply: "All goals completed or none set yet — dream big and plant a bold 2027 goal! 🌙",
      decision: { priority: "goal", title: "Add a Goal", actionLabel: "Open Goals", actionType: "navigate", target: "Goals" },
    };
  }

  if (/(timetable|schedule|study|exam|plan|next|task|focus|todo|do now)/.test(q)) {
    if (nextRoutine) {
      return {
        reply: `Next timetable block: ${nextRoutine.time ? `${nextRoutine.time} · ` : ""}"${nextRoutine.task}". Start a 10-min sprint now! ⚡`,
        decision: { priority: "task", title: nextRoutine.task, actionLabel: "Go to Checklist", actionType: "scroll-checklist", target: "Home" },
      };
    }
    if (unfinishedQuick) {
      return {
        reply: `Quick win waiting: "${unfinishedQuick.text}". Knock it out and treat yourself! 🐾`,
        decision: { priority: "task", title: unfinishedQuick.text, actionLabel: "Go to Checklist", actionType: "scroll-checklist", target: "Home" },
      };
    }
    return {
      reply: `Your best move right now: ${decision.title}. Luka's cheering you on! ⚡`,
      decision,
    };
  }

  if (/(sleep|night|bed|rest)/.test(q)) {
    return {
      reply: "Double-tap Luka → 🌙 Sleep if you want me to nap too! Rest well and recharge for tomorrow! 💤",
      decision: null,
    };
  }

  return {
    reply: `Today: ${summary.percent}% done (Score ${arcane.score}/100). Best next move: "${decision.title}" — you've got this! ✨`,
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
      title: "Luka Reminder Bell! 🐾",
      body: `Don't make Luka hiss — it's time for: ${rem.text}!`,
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

/**
 * Pure Luka 1x-Tap Hit Reaction & Emotional/Angry Escalation Engine.
 * - Even while sleeping, 1x tap jolts Luka awake with a shocked sleepy-hurt reaction!
 * - Continuous hits escalate smoothly: Hurt (1) -> Emotional Crying (2) -> Angry (3) -> Furious (4) -> Wild Beast (5+).
 */
export function computeLukaHitReaction({ hitStreak = 1, wasSleeping = false } = {}) {
  const count = Math.max(1, Number(hitStreak) || 1);
  if (count === 1) {
    if (wasSleeping) {
      return {
        stage: "sleep-hit",
        emotion: "hurt",
        triggerBeast: false,
        title: "🥺 Luka jolted awake!",
        text: "OW!! I was dreaming of shiny tuna!! Why did you hit me in my sleep?! 🥺💢",
      };
    }
    return {
      stage: "hurt",
      emotion: "hurt",
      triggerBeast: false,
      title: "🥺 Luka got bonked!",
      text: "Ouch!! Hey, why'd you hit Luka?! That actually hurt my tiny head! 🥺😿",
    };
  }
  if (count === 2) {
    return {
      stage: "crying",
      emotion: "crying",
      triggerBeast: false,
      title: "😢 Luka is hurt!",
      text: "Sniff... you hit me AGAIN?! My little black-cat feelings are really hurt... rub me to say sorry! 😢💔",
    };
  }
  if (count === 3) {
    return {
      stage: "angry",
      emotion: "angry",
      triggerBeast: false,
      title: "😾 Luka is ANGRY!",
      text: "HEY!! STOP HITTING ME!! My ears are flat and I'm getting REALLY angry now!! 😾💢",
    };
  }
  if (count === 4) {
    return {
      stage: "furious",
      emotion: "angry",
      triggerBeast: false,
      title: "😾🔥 LUKA IS FURIOUS!",
      text: "LAST WARNING!! Hit Luka ONE MORE TIME and you're waking the WILD BEAST!! 😾🔥💢",
    };
  }
  return {
    stage: "beast-rage",
    emotion: "beast",
    triggerBeast: true,
    title: "🔥 WILD BEAST LUKA!!",
    text: "THAT'S IT!! YOU ASKED FOR IT!! LUKA IS GOING FULL WILD BEAST!! 😈🔥🐾",
  };
}

// Backward-compatible aliases so existing imports & tests stay 100% green
export const askMinaBrain = askLukaBrain;
export const generateMinaIdleThought = generateLukaIdleThought;
export const generateMinaBotherLine = generateLukaBotherLine;
export const generateMinaPetResponse = generateLukaPetResponse;
export const generateMinaBeastLine = generateLukaBeastLine;
export const generateMinaBeastCalmLine = generateLukaBeastCalmLine;
