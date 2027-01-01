/**
 * Luka's Funny Modern Spoken English Trainer (APK-Only Hidden Coach Attribute & Skill).
 *
 * Built on modern communicative Spoken English strategies (zero boring grammar lectures!):
 * 1. Gentle Recast / Glow-Up  -> responds warmly first, then gives a crisp native upgrade.
 * 2. Natural Chunking / Vocab -> upgrades basic textbook words into real spoken chunks.
 * 3. Shadowing & Rhythm Drill -> Luka speaks a natural phrase aloud so the user repeats it.
 * 4. Micro Real-Life Roleplay -> quick 1-turn fun scenarios (Coffee, Interview, Friends, Travel, Saying No).
 * 5. Singlish -> English Bridge -> turns Sri Lankan Singlish/Sinhala into natural casual + polite English.
 * 6. Zero-Fear Confidence Challenge -> fun 15-second speaking prompt with zero grammar shame.
 */

import { todayKey } from "../utils/date.js";

const COACH_STORAGE_KEY = "my2027_apk_luka_en_coach_v1";

export const ENGLISH_COACH_STRATEGIES = [
  { id: "glowup", label: "✨ Glow-Up", shortDesc: "Chat freely — Luka secretly polishes your English!" },
  { id: "shadow", label: "🗣️ Shadow", shortDesc: "Hear Luka say a smooth phrase & echo it back!" },
  { id: "roleplay", label: "🎭 Roleplay", shortDesc: "Fun real-life mini scenes with Luka in character!" },
  { id: "bridge", label: "🇱🇰→🇬🇧 Bridge", shortDesc: "Type Singlish/Sinhala -> get natural spoken English!" },
  { id: "vocab", label: "🔥 Vocab", shortDesc: "Turn basic words into fluent modern phrases!" },
];

export const ROLEPLAY_SCENARIOS = [
  {
    id: "coffee",
    title: "☕ Ordering Iced Coffee",
    opener: "Welcome to Witch Brew Café! What can I get started for you today — hot, iced, or extra dramatic? ☕😼",
    targetChunk: "Could I grab an iced latte with less sugar, please?",
    tip: "Use 'Could I grab...' instead of 'Give me...' — instantly sounds friendly and native!",
  },
  {
    id: "interview",
    title: "💼 Interview Icebreaker",
    opener: "Hi! Thanks for coming in today — tell me a little bit about yourself in 2 chill sentences! 💼🐾",
    targetChunk: "I'm a fast learner who loves solving real problems and staying organized.",
    tip: "Start with 'I'm someone who...' or 'I'm really into...' instead of stiff 'My name is... I am...'",
  },
  {
    id: "say_no",
    title: "🙅‍♀️ Politely Saying No",
    opener: "Hey bestie! Can you drop everything and come hang out in 10 minutes?! Say no politely! 😼",
    targetChunk: "I'd love to, honestly, but I'm super swamped today — can we take a rain check?",
    tip: "'Take a rain check' = polite native magic for 'not today, let's do it another time!'",
  },
  {
    id: "friends",
    title: "💬 Catching Up With Friends",
    opener: "OMG long time no see!! How've you been lately? Spill the tea in 2 sentences! ✨🐾",
    targetChunk: "I've been keeping busy! Things have been a bit hectic, honestly, how about you?",
    tip: "Drop 'I am fine thank you' — say 'I've been keeping busy!' or 'Can't complain!'",
  },
  {
    id: "travel",
    title: "✈️ Airport / Travel Help",
    opener: "Excuse me, traveler! Your boarding gate just changed — ask me where to go! ✈️😼",
    targetChunk: "Hey, sorry to bother you — could you point me toward Gate 12?",
    tip: "'Could you point me toward...' sounds effortlessly smooth anywhere in the world!",
  },
  {
    id: "compliment",
    title: "🌟 Smooth Small Talk",
    opener: "Ooh I just walked in wearing a brand-new velvet witch hat — hit me with a natural compliment! 🎩✨",
    targetChunk: "Wait, I love that hat on you — it totally suits your vibe!",
    tip: "Add 'Wait,' or 'Honestly,' at the start to sound genuinely spontaneous!",
  },
];

export const SHADOW_DRILLS = [
  {
    phrase: "Honestly, I'm kinda wiped out today.",
    rhythm: "HON-est-ly, I'm KIN-da WIPED OUT to-day.",
    meaning: "Way more natural than 'Today I am very tired.'",
    funnyNote: "Say it with a tiny dramatic sigh — Luka gives bonus points! 😼",
  },
  {
    phrase: "Wait, let me double-check that real quick.",
    rhythm: "WAIT, lem-me DOU-ble-check that REAL quick.",
    meaning: "Smooth everyday phrase for work, uni, or texting.",
    funnyNote: "Sounds 10x cooler than 'Wait please I will check again.' ⚡",
  },
  {
    phrase: "I'm not really in the mood right now, maybe later?",
    rhythm: "I'm NOT real-ly in the MOOD right now, MAY-be LA-ter?",
    meaning: "Polite, natural way to replace 'No mood now.'",
    funnyNote: "Official black-cat boundary-setting spell! 🐾",
  },
  {
    phrase: "That totally slipped my mind — my bad!",
    rhythm: "That TO-tal-ly SLIPPED my mind — my BAD!",
    meaning: "Natural spoken upgrade for 'I forgot sorry.'",
    funnyNote: "Works every time you forget to pet Luka too! 😼💜",
  },
  {
    phrase: "Let's call it a day and recharge.",
    rhythm: "Let's CALL it a DAY and re-CHARGE.",
    meaning: "Native idiom meaning 'Let's finish work and rest.'",
    funnyNote: "Say it aloud when closing your books tonight! 🌙",
  },
  {
    phrase: "No worries at all, take your time!",
    rhythm: "No WOR-ries at ALL, TAKE your time!",
    meaning: "Warm, effortless upgrade for 'No problem, do slowly.'",
    funnyNote: "Instant friendly-human aura unlocked! ✨",
  },
  {
    phrase: "I'm trying to get back on track this week.",
    rhythm: "I'm TRY-na get BACK on TRACK this week.",
    meaning: "Natural way to say 'I want to start studying/working properly again.'",
    funnyNote: "Say it like a main character in a comeback montage! 🔥",
  },
  {
    phrase: "Could you run that by me one more time?",
    rhythm: "Could you RUN that BY me one more TIME?",
    meaning: "Confident upgrade for 'Please repeat again.'",
    funnyNote: "Sounds like a CEO cat in a tiny tie! 👔🐾",
  },
];

export const VOCAB_UPGRADES = [
  { basic: "very tired", modern: "wiped out / drained", example: "I'm totally wiped out after classes." },
  { basic: "very happy", modern: "over the moon / hyped", example: "I'm so hyped for this weekend!" },
  { basic: "very busy", modern: "swamped / packed", example: "My schedule is packed today." },
  { basic: "very hungry", modern: "starving", example: "I'm starving — let's grab a bite!" },
  { basic: "very angry", modern: "fed up / ticked off", example: "I'm honestly fed up with delays." },
  { basic: "very good", modern: "solid / awesome / spot-on", example: "That idea is spot-on!" },
  { basic: "I don't know", modern: "beats me / honestly, no clue", example: "Honestly, no clue — let's check!" },
  { basic: "wait a minute", modern: "hang on a sec", example: "Hang on a sec, I'm almost ready." },
  { basic: "I understand", modern: "gotcha / makes total sense", example: "Gotcha, that makes total sense!" },
  { basic: "tell me", modern: "fill me in / spill it", example: "Fill me in on what happened!" },
];

const SINGLISH_BRIDGE_RULES = [
  {
    re: /(kammali|kammeli|lazy|no mood)/i,
    casual: "I'm feeling super lazy today — zero motivation!",
    polite: "I'm a bit low on energy today.",
    why: "Add 'zero motivation' or 'low on energy' to sound effortlessly natural!",
  },
  {
    re: /(mahansi|mahansii|nidimatha|nidimathai|very tired|i tired|so tired)/i,
    casual: "I'm totally wiped out today, I need a nap!",
    polite: "It's been a long day — I'm quite exhausted.",
    why: "'Wiped out' is the #1 modern spoken upgrade for 'very tired'!",
  },
  {
    re: /(badagini|badaginii|hungry|kanna oni|kanna one)/i,
    casual: "I'm starving — let's grab a bite!",
    polite: "I'm getting pretty hungry, shall we get some food?",
    why: "'Grab a bite' sounds way smoother than 'eat food'!",
  },
  {
    re: /(poddak|tikak|tkk).*(inna|kal|wait)|wait little/i,
    casual: "Hang on a sec, I'll be right there!",
    polite: "Could you give me just a moment, please?",
    why: "'Hang on a sec' is everyday native gold!",
  },
  {
    re: /(mata terenne na|terenne na|therenne|don'?t understand|no understand)/i,
    casual: "Wait, I didn't quite catch that — could you explain it again?",
    polite: "Sorry, I'm not quite following — could you walk me through it?",
    why: "'Didn't quite catch that' sounds confident and polite!",
  },
  {
    re: /(kamak na|kmk na|awulak na|no problem|its ok|it ok)/i,
    casual: "No worries at all, we're all good!",
    polite: "That's completely fine, don't worry about it.",
    why: "'No worries at all' beats robotic 'No problem' every time!",
  },
  {
    re: /(mata dukai|mt dukai|duka|i sad|im sad|feel sad)/i,
    casual: "I'm feeling a bit down today, honestly.",
    polite: "I've been having a rough day.",
    why: "'Feeling a bit down' or 'having a rough day' is super natural spoken English!",
  },
  {
    re: /(kohomada|khmd|khmada|how are you|how u)/i,
    casual: "Hey! How's it going? What's been up?",
    polite: "Hi! How have you been lately?",
    why: "Native speakers usually say 'How's it going?' more than textbook 'How are you?'",
  },
  {
    re: /(mokada karanne|mkd krnne|mkd|what doing|what u doing)/i,
    casual: "Hey, what are you up to right now?",
    polite: "What are you working on at the moment?",
    why: "'What are you up to?' is the coolest everyday spoken chunk!",
  },
  {
    re: /(passe katha|passe krmu|talk later|later do)/i,
    casual: "Let's catch up later — I'll text you!",
    polite: "Let's pick this up a bit later.",
    why: "'Catch up later' sounds warm, friendly, and modern!",
  },
];

const BROKEN_ENGLISH_RECASTS = [
  {
    re: /\bi\s+(?:am\s+)?very\s+tired\b/i,
    native: "I'm totally wiped out today.",
    why: "Swap 'very tired' -> 'wiped out' or 'exhausted' for instant fluency!",
  },
  {
    re: /\b(?:i\s+no\s+mood|no\s+mood\s+(?:to\s+)?(?:work|study|do)?)\b/i,
    native: "I'm just not in the mood to work right now.",
    why: "Use 'not in the mood to + verb' — super clean spoken chunk!",
  },
  {
    re: /\bmy\s+head\s+(?:is\s+)?pain(?:ing)?\b/i,
    native: "I've got a pounding headache right now.",
    why: "In spoken English we say 'I have a headache', not 'my head is paining'!",
  },
  {
    re: /\byesterday\s+i\s+go\b/i,
    native: "Yesterday I went out...",
    why: "Past-time cue ('yesterday') -> switch 'go' to 'went'!",
  },
  {
    re: /\bi\s+am\s+agree\b/i,
    native: "I totally agree with that!",
    why: "Drop 'am' before 'agree' — just say 'I agree' or 'I totally agree'!",
  },
  {
    re: /\breturn\s+back\b/i,
    native: "I'll head back soon.",
    why: "'Return' already means 'back' — or say 'head back' to sound native!",
  },
  {
    re: /\bdiscuss\s+about\b/i,
    native: "Let's talk about it / Let's discuss it.",
    why: "'Discuss' doesn't need 'about' — or use 'talk about' for casual speech!",
  },
  {
    re: /\bmore\s+better\b/i,
    native: "Way better / much better!",
    why: "Never stack 'more' + 'better' — say 'way better' like a native!",
  },
  {
    re: /\b(?:he|she|it)\s+don'?t\b/i,
    native: "He/She doesn't...",
    why: "With he/she/it, snap into 'doesn't'!",
  },
  {
    re: /\bi\s+didn'?t\s+(?:went|ate|saw|did|came|bought)\b/i,
    native: "Use base verb after 'didn't' (e.g. 'I didn't go / eat / see').",
    why: "'Didn't' already carries the past tense, so the next verb stays simple!",
  },
  {
    re: /\bi\s+(?:tired|sad|happy|busy|hungry|stressed|bored)\b/i,
    native: "I'm feeling a bit tired / busy / stressed today.",
    why: "Pop in 'I'm' (I am) before feelings — 'I'm tired', 'I'm busy'!",
  },
  {
    re: /\bdo\s+a?\s*mistake\b/i,
    native: "Make a mistake (e.g. 'Oops, I made a tiny mistake!').",
    why: "In natural English we always 'make' a mistake, never 'do' a mistake!",
  },
];

export function computeEnglishCoachRank(xp = 0) {
  const n = Math.max(0, Number(xp) || 0);
  if (n >= 250) return { level: 5, title: "Native Icon 👑", nextXp: null };
  if (n >= 140) return { level: 4, title: "Fluent Witch ✨", nextXp: 250 };
  if (n >= 70) return { level: 3, title: "Smooth Talker 🔥", nextXp: 140 };
  if (n >= 25) return { level: 2, title: "Chatty Paw 🐾", nextXp: 70 };
  return { level: 1, title: "Shy Kitten 🐱", nextXp: 25 };
}

export function getEnglishCoachProfile() {
  const defaults = {
    enabled: true, // Active by default inside APK as Luka's hidden Spoken English Trainer skill!
    strategy: "glowup",
    xp: 0,
    phrasesLearned: 0,
    streakDays: 0,
    lastPracticeDate: "",
    activeScenarioId: "coffee",
    drillIndex: 0,
  };
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(COACH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return { ...defaults, ...parsed };
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return defaults;
}

export function saveEnglishCoachProfile(patch = {}) {
  const next = { ...getEnglishCoachProfile(), ...patch };
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(COACH_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore
  }
  return next;
}

export function recordEnglishPractice(xpGain = 5, now = new Date()) {
  const cur = getEnglishCoachProfile();
  const today = todayKey(now);
  let streakDays = cur.streakDays || 0;
  if (cur.lastPracticeDate !== today) {
    streakDays = streakDays + 1;
  }
  return saveEnglishCoachProfile({
    xp: (cur.xp || 0) + Math.max(1, Number(xpGain) || 5),
    phrasesLearned: (cur.phrasesLearned || 0) + 1,
    streakDays,
    lastPracticeDate: today,
  });
}

export function getNextShadowDrill() {
  const cur = getEnglishCoachProfile();
  const idx = (cur.drillIndex || 0) % SHADOW_DRILLS.length;
  const drill = SHADOW_DRILLS[idx];
  saveEnglishCoachProfile({ drillIndex: (idx + 1) % SHADOW_DRILLS.length });
  return drill;
}

export function getNextVocabUpgrade() {
  const cur = getEnglishCoachProfile();
  const idx = (cur.drillIndex || 0) % VOCAB_UPGRADES.length;
  const item = VOCAB_UPGRADES[idx];
  saveEnglishCoachProfile({ drillIndex: (idx + 1) % VOCAB_UPGRADES.length });
  return item;
}

export function getActiveRoleplayScenario(scenarioId) {
  const id = scenarioId || getEnglishCoachProfile().activeScenarioId;
  return ROLEPLAY_SCENARIOS.find((s) => s.id === id) || ROLEPLAY_SCENARIOS[0];
}

export function cycleRoleplayScenario() {
  const cur = getEnglishCoachProfile();
  const idx = ROLEPLAY_SCENARIOS.findIndex((s) => s.id === cur.activeScenarioId);
  const next = ROLEPLAY_SCENARIOS[(idx + 1) % ROLEPLAY_SCENARIOS.length];
  saveEnglishCoachProfile({ activeScenarioId: next.id, strategy: "roleplay", enabled: true });
  return next;
}

/**
 * Detects if a message is explicitly asking for Spoken English training, translation, or correction.
 */
export function isEnglishCoachingRequest(text) {
  const s = String(text || "").trim().toLowerCase();
  if (!s) return false;
  return (
    /(how to say|how do i say|say .+ in english|english walin|english walata|ingrisi|fix my english|correct my english|check my english|english coach|english trainer|practice english|spoken english|shadow drill|roleplay|vocab upgrade|fluency|native way to say)/i.test(
      s
    )
  );
}

/**
 * Detects common broken-English patterns so Luka can gently offer a fun native Glow-Up.
 */
export function detectBrokenEnglishIssue(text) {
  const s = String(text || "").trim();
  if (!s || s.length < 4) return null;
  for (const rule of BROKEN_ENGLISH_RECASTS) {
    if (rule.re.test(s)) {
      return {
        native: rule.native,
        why: rule.why,
        drill: rule.native,
      };
    }
  }
  return null;
}

/**
 * Automatically chooses the smartest Spoken English strategy purely from the user's message —
 * ZERO manual switches or settings required!
 */
export function selectAutoEnglishStrategy(userText = "", lang = "en") {
  const s = String(userText || "").trim();
  if (!s) return "glowup";
  if (/(how to say|how do i say|say .+ in english|english walin|english walata|ingrisi)/i.test(s)) {
    return "bridge";
  }
  if (/(roleplay|practice speaking|practice interview|order coffee|conversation practice|scene)/i.test(s)) {
    return "roleplay";
  }
  if (/(shadow|pronunciation|repeat after|accent|speak smoothly|drill)/i.test(s)) {
    return "shadow";
  }
  if (/(better word|vocab|vocabulary|native word|upgrade my word|idiom|slang)/i.test(s)) {
    return "vocab";
  }
  return "glowup";
}

/**
 * Instant Offline Modern Spoken English Trainer (works with ZERO internet too!).
 */
export function runOfflineEnglishCoach(text, lang = "en", strategyOverride = null) {
  const strategy = strategyOverride || selectAutoEnglishStrategy(text, lang);
  const s = String(text || "").trim();

  // 1. Explicit Singlish/Sinhala -> Natural Spoken English Bridge
  if (strategy === "bridge" || /(how to say|say .+ in english|english walin|ingrisi)/i.test(s)) {
    for (const rule of SINGLISH_BRIDGE_RULES) {
      if (rule.re.test(s)) {
        recordEnglishPractice(6);
        return {
          reply:
            lang === "si"
              ? `ඔන්න සුපිරි Natural English! Casual: "${rule.casual}" · Polite: "${rule.polite}" 🎓🐾`
              : `Ooh native glow-up unlocked! Casual: "${rule.casual}" · Polite: "${rule.polite}" 🎓🐾`,
          emotion: "giggle",
          englishTip: {
            native: rule.casual,
            why: rule.why,
            drill: rule.casual,
          },
        };
      }
    }
    const drill = getNextShadowDrill();
    recordEnglishPractice(4);
    return {
      reply: `Try saying it smoothly like a native: "${drill.phrase}" — tap 🔊 and echo Luka! 🗣️🐾`,
      emotion: "giggle",
      englishTip: {
        native: drill.phrase,
        why: drill.meaning,
        drill: drill.phrase,
      },
    };
  }

  // 2. Shadowing & Rhythm Drill
  if (strategy === "shadow" || /shadow drill/i.test(s)) {
    const drill = getNextShadowDrill();
    recordEnglishPractice(5);
    return {
      reply: `Shadow Drill time! Repeat after Luka: "${drill.phrase}" — ${drill.funnyNote}`,
      emotion: "giggle",
      englishTip: {
        native: drill.phrase,
        why: `Rhythm: ${drill.rhythm} (${drill.meaning})`,
        drill: drill.phrase,
      },
    };
  }

  // 3. Modern Vocab Upgrade
  if (strategy === "vocab" || /vocab/i.test(s)) {
    const v = getNextVocabUpgrade();
    recordEnglishPractice(5);
    return {
      reply: `Vocab Glow-Up! Ditch "${v.basic}" and flex "${v.modern}" instead! 🔥🐾`,
      emotion: "giggle",
      englishTip: {
        native: v.example,
        why: `Basic "${v.basic}" → Modern "${v.modern}"`,
        drill: v.example,
      },
    };
  }

  // 4. Micro Roleplay
  if (strategy === "roleplay" || /roleplay/i.test(s)) {
    const sc = getActiveRoleplayScenario();
    const issue = detectBrokenEnglishIssue(s);
    recordEnglishPractice(6);
    if (s && !/roleplay|start|next scene/i.test(s)) {
      return {
        reply: issue
          ? `Haha love the confidence! Smooth line for ${sc.title}: "${issue.native}" — keep going! 🎭🐾`
          : `Ooh smooth delivery!! Next native power-line for ${sc.title}: "${sc.targetChunk}" 🎭✨`,
        emotion: "giggle",
        englishTip: issue || {
          native: sc.targetChunk,
          why: sc.tip,
          drill: sc.targetChunk,
        },
      };
    }
    return {
      reply: `🎭 ${sc.title}: ${sc.opener}`,
      emotion: "giggle",
      englishTip: {
        native: sc.targetChunk,
        why: sc.tip,
        drill: sc.targetChunk,
      },
    };
  }

  // 5. Default Auto Glow-Up: catch broken English gently!
  const issue = detectBrokenEnglishIssue(s);
  if (issue) {
    recordEnglishPractice(5);
    return {
      reply: `Totally got you! (Secret Cat Coach Glow-Up: "${issue.native}" — try saying it aloud!) 🎓🐾`,
      emotion: "giggle",
      englishTip: issue,
    };
  }

  return null;
}

/**
 * Builds the Spoken English Trainer instruction block for NVIDIA NIM system prompts.
 * Fully automated — Luka automatically adapts strategy to what the user needs with ZERO manual toggles!
 */
export function buildEnglishCoachPromptAddon(userText, lang = "en") {
  const profile = getEnglishCoachProfile();
  const strategy = selectAutoEnglishStrategy(userText, lang);
  const rank = computeEnglishCoachRank(profile.xp);
  const scenario = getActiveRoleplayScenario(profile.activeScenarioId);

  const strategyRules = {
    glowup:
      "STRATEGY = GENTLE GLOW-UP: First react naturally & hilariously to what the user said. If they used broken English, awkward phrasing, OR asked in Singlish/Sinhala, include a super-short modern native upgrade in `englishTip` without ever sounding like a strict teacher!",
    shadow:
      "STRATEGY = SHADOWING & RHYTHM DRILL: Give a punchy, high-frequency everyday spoken English chunk in `englishTip.drill` with natural contractions ('gonna', 'kinda', 'I've got') and playfully challenge the user to say it aloud after Luka!",
    roleplay:
      `STRATEGY = MICRO ROLEPLAY (${scenario.title}): Stay playfully in character for this scene, react to the user's line in 1–2 short fun sentences, and give them a smooth native phrasing upgrade in \`englishTip\`.`,
    bridge:
      "STRATEGY = SINGLISH/SINHALA -> NATURAL ENGLISH BRIDGE: Translate the user's Sri Lankan Singlish/Sinhala idea into natural, modern spoken English (never stiff textbook translation!), explain the nuance in 1 tiny funny line in `englishTip.why`, and put the smooth English sentence in `englishTip.native` & `englishTip.drill`.",
    vocab:
      "STRATEGY = MODERN VOCAB UPGRADE: Upgrade any basic word the user used (or teach 1 fresh spoken collocation/idiom like 'wiped out', 'swamped', 'hang on a sec', 'grab a bite') inside `englishTip` with a real example sentence!",
  };

  return [
    "",
    `SPOKEN ENGLISH TRAINER SKILL (ACTIVE · User Rank: ${rank.title} · Streak: ${profile.streakDays}d):`,
    "- You are ALSO a funny, encouraging, zero-judgment MODERN Spoken English Trainer who uses real-life conversational chunks, contractions, idioms, and shadowing — NEVER boring grammar jargon!",
    "- Understand ALL broken English (missing 'am/is/are', wrong tense, literal Sri Lankan translations like 'my head is paining', 'return back', 'today no mood') AND ALL Singlish styles ('khmd', 'mkd', 'mt', 'bn', 'watura', 'wiyadam', 'kammali', 'ekk', 'dnna', mixed English+Sinhala).",
    `- ${strategyRules[strategy] || strategyRules.glowup}`,
    lang === "si"
      ? "- Because the user wrote/spoke in Sinhala/Singlish, keep `reply` warm in Sinhala (සිංහල) while putting the natural modern spoken ENGLISH phrase inside `englishTip.native` and `englishTip.drill`!"
      : "- Keep `reply` playful & short, and put the polished spoken English upgrade in `englishTip` whenever helpful (or set `englishTip: null` if their English was already super natural and they just ran an app command).",
    'Extended JSON format: {"reply":"<1-2 short sentences>","emotion":"giggle|comfort|friendly|purring|bothering","action":{"type":"none"},"englishTip":{"native":"<smooth spoken English>","why":"<funny 1-line speaking tip>","drill":"<phrase to repeat aloud>"} | null}',
  ].join("\n");
}
