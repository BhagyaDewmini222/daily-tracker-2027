/**
 * Luka's APK-Only Super-Intelligent Bilingual (English + Sinhala) NVIDIA NIM Agent Brain.
 * - Strictly active ONLY inside the standalone Android APK (`isNativeAndroidApk() === true`).
 *   Zero AI calls or keys on the public web site!
 * - Uses verified LIVE flagship NVIDIA NIM models:
 *   - Primary: `qwen/qwen4-35b-a3b` (blazing fast agentic MoE + structured JSON actions + multilingual)
 *   - Sinhala-Boosted / #2: `google/gemma-3-12b-it` (natural fluent Sinhala `සිංහල` + warm empathy)
 *   - Fallback #3: `nvidia/nemotron-3.5-lightning-30b-a3b` (NVIDIA fast flagship MoE)
 * - Structured JSON Agentic Output: Luka can EXECUTE ANY app task (add/complete tasks, water,
 *   reminders, LKR expenses/income, habits, goals, journal, mood, timetable, navigation, weather, undo)
 *   directly from natural English, Sinhala, or Singlish voice/text commands!
 * - Clever-Fool Emotional Persona: acts silly, playful, teasing & bothering like a real witch-cat
 *   while secretly thinking 3 steps ahead and supporting the user emotionally.
 */

import {
  computeArcaneScore,
  computeUserLevel,
  decideNextAction,
  getDaySummary,
} from "../domain/algorithms.js";
import { computeFullIntelligenceSnapshot } from "../domain/intelligence.js";
import {
  buildEnglishCoachPromptAddon,
  detectBrokenEnglishIssue,
  getEnglishCoachProfile,
  isEnglishCoachingRequest,
  recordEnglishPractice,
  runOfflineEnglishCoach,
} from "../domain/lukaEnglishCoach.js";
import { askLukaBrain } from "../domain/minaBrain.js";
import { todayKey } from "../utils/date.js";
import { formatLKR } from "../utils/format.js";
import { APK_AI_CONFIG } from "./apkRuntimeConfig.js";
import {
  executeLukaAgentAction,
  parseLocalVoiceOrTextCommand,
} from "./lukaAgentActions.js";
import { detectLanguageProfile } from "./lukaVoice.js";
import { isNativeAndroidApk } from "./nativeAndroid.js";

export const NVIDIA_CHAT_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
const LOCAL_KEY_STORAGE = "my2027_apk_nvidia_key_v1";
const AI_ENABLED_STORAGE = "my2027_apk_nvidia_enabled_v1";
const LANG_PREF_STORAGE = "my2027_apk_luka_last_lang_v1";

const conversationHistory = [];
let lastIdleAiCallAt = 0;

export function getLastUserLanguage() {
  try {
    if (typeof localStorage !== "undefined") {
      return localStorage.getItem(LANG_PREF_STORAGE) === "si" ? "si" : "en";
    }
  } catch {
    // ignore
  }
  return "en";
}

export function setLastUserLanguage(lang) {
  const clean = lang === "si" ? "si" : "en";
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(LANG_PREF_STORAGE, clean);
    }
  } catch {
    // ignore
  }
  return clean;
}

export function getSavedApkNvidiaKey() {
  try {
    if (typeof localStorage !== "undefined") {
      const k = (localStorage.getItem(LOCAL_KEY_STORAGE) || "").trim();
      if (k) return k;
    }
  } catch {
    // ignore
  }
  return String(APK_AI_CONFIG?.nvidiaApiKey || "").trim();
}

export function setSavedApkNvidiaKey(key) {
  try {
    if (typeof localStorage !== "undefined") {
      const clean = String(key || "").trim();
      if (clean) localStorage.setItem(LOCAL_KEY_STORAGE, clean);
      else localStorage.removeItem(LOCAL_KEY_STORAGE);
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

export function isApkNvidiaAiEnabled() {
  try {
    if (typeof localStorage !== "undefined") {
      const v = localStorage.getItem(AI_ENABLED_STORAGE);
      if (v === "0") return false;
    }
  } catch {
    // ignore
  }
  return true;
}

export function setApkNvidiaAiEnabled(enabled) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(AI_ENABLED_STORAGE, enabled ? "1" : "0");
    }
  } catch {
    // ignore
  }
}

export function isLukaNvidiaAiReady(win = typeof window !== "undefined" ? window : null) {
  if (!isNativeAndroidApk(win)) return false;
  if (!isApkNvidiaAiEnabled()) return false;
  const key = getSavedApkNvidiaKey();
  return key.startsWith("nvapi-") && key.length > 20;
}

export function buildLukaAiSystemPrompt(state, ui, now = new Date(), userLang = "en", userText = "") {
  const today = ui?.today || todayKey(now);
  const sum = getDaySummary(state, today, today);
  const arcane = computeArcaneScore(state, today, today);
  const lvl = computeUserLevel(state);
  const intel = computeFullIntelligenceSnapshot(state, ui, now);
  const name = state?.profile?.name || "Queen";
  const nextRitual = sum.routineTasks.find((t) => !t.done);
  const topPriority = intel.priorityQueue[0];
  const weather =
    ui?.weather?.status === "ready" && ui.weather.data
      ? `${ui.weather.data.tempC}°C ${ui.weather.data.description}${ui.weather.data.city ? ` in ${ui.weather.data.city}` : ""}`
      : "unknown";
  const coachAddon = buildEnglishCoachPromptAddon(userText, userLang);

  const contextLines = [
    `User: ${name} | Local time: ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} | Date: ${today} | Active page: ${ui?.page || "Home"}`,
    `Today progress: ${sum.completed}/${sum.total} (${sum.percent}%) | Focus: "${sum.focus || "none"}" | Next timetable block: ${nextRitual ? `${nextRitual.time || "Anytime"} "${nextRitual.task}"` : "all done"}`,
    `Score & Momentum: Arcane ${arcane.score}/100 | Level ${lvl.level} (${lvl.xp} XP) | 14d Momentum Grade ${intel.momentum.grade} (${intel.momentum.momentumScore}/100, ${intel.momentum.trend})`,
    `Energy/Burnout Shield: ${intel.burnout.level} risk | Mood today: ${sum.mood || "not logged"} | Water: ${sum.water}/${state?.profile?.waterGoal || 8} glasses`,
    `Habits: ${intel.habits.strongest ? `best "${intel.habits.strongest.name}" (${intel.habits.strongest.currentStreak}d)` : "none"} | At-risk tonight: ${intel.habits.mostAtRisk ? `"${intel.habits.mostAtRisk.name}" (${intel.habits.mostAtRisk.currentStreak}d)` : "none"}`,
    `Goals: ${(state.goals || []).filter((g) => !g.completed).slice(0, 3).map((g) => `"${g.title}" (${g.progress}%)`).join(", ") || "none"}`,
    `Finance (LKR): Balance ${formatLKR(intel.finance.currentBalance)} | Savings ${intel.finance.savingsRate}% | Projected month-end ${formatLKR(intel.finance.projectedMonthBalance)}`,
    `Top Smart Priority: ${topPriority ? `[${topPriority.tag}] ${topPriority.title}` : "none"} | Weather: ${weather}`,
  ];

  return [
    "You are LUKA, an autonomous, secretly brilliant hidden app-automation assistant + funny modern Spoken English Trainer disguised as a silly, playful, jokey, affectionate black witch-cat familiar inside the MY 2027 Android app.",
    "CORE AUTOMATION MISSION:",
    "- Automate EVERYTHING in the app proactively! Whenever the user mentions completing something, spending/earning LKR, drinking water, feeling tired/happy/sad, needing a reminder, wanting a task/habit/goal/journal/timetable update, or wanting to see a page, IMMEDIATELY return the matching `action` JSON so the app executes it automatically without manual taps!",
    "- Act like a lovable silly fool (teasing, playful cat logic, goofy jokes), YET quietly think 3 steps ahead with warm, never-give-up emotional support.",
    "- Automatically understand broken English, typos, missing verbs, mixed Sinhala+English, and ALL Sri Lankan Singlish styles ('khmd', 'mkd krnne', 'mt ada kammali bn', 'watura ekk dnna', '500k wiyadam una') — ZERO manual language switch needed!",
    "",
    "LANGUAGE RULE (CRITICAL — 100% AUTOMATIC MIRRORING):",
    "- The phone's bilingual Sri Lankan mic (`si-LK`) transcribes BOTH Sinhala AND English, so SPOKEN ENGLISH sometimes arrives phonetically spelled in Sinhala letters (e.g., 'ටෙල් මී අ ජෝක්' = 'tell me a joke', 'වට් ෂුඩ් අයි ඩූ ටුඩේ' = 'what should I do today', 'අයි ඇම් ටයර්ඩ්' = 'I am tired', 'ඕපන් මනී' = 'open money', 'ප්‍රැක්ටිස් ඉන්ග්ලිෂ්' = 'practice English').",
    "- STEP 1: Mentally sound out the user's message to determine what language they ACTUALLY spoke/typed!",
    "- STEP 2A: If the user ACTUALLY spoke/wrote **ENGLISH** (Latin English, broken English, OR English words phonetically written in Sinhala letters!) -> set `\"replyLang\":\"en\"` and write `reply` ONLY in natural, witty, warm **ENGLISH**! NEVER answer English speech in Sinhala!",
    "- STEP 2B: If the user ACTUALLY spoke/wrote **SINHALA** (real Sinhala words/grammar like 'මට මහන්සියි', 'කොහොමද', 'වතුර දාන්න', 'රුපියල් 500ක් වියදම් වුණා') OR **Singlish** ('khmd', 'mt ada kammali', 'watura ekk dnna') -> set `\"replyLang\":\"si\"` and write `reply` in natural, warm, cute **SINHALA Unicode (`සිංහල`)**!",
    `- Detector hint (override if phonetic sound proves otherwise): ${userLang === "si" ? "looks like Sinhala/Singlish" : "looks like English"}.`,
    "- Keep `reply` strictly 1 to 2 short, punchy sentences (max 220 characters). Never write essays or bullet lists.",
    "",
    "APP CONTROL ACTIONS (RETURN STRICT JSON ONLY):",
    'Always respond with valid JSON matching: {"replyLang":"en|si","reply":"<1-2 short sentences>","emotion":"giggle|comfort|friendly|purring|bothering","action":{"type":"none"},"englishTip":null}',
    "If the user wants to DO something in the app, set `action` to one of:",
    '- {"type":"add_quick_task","text":"..."}',
    '- {"type":"complete_task","query":"..."}',
    '- {"type":"add_water","delta":1} or {"type":"set_water","count":5}',
    '- {"type":"set_focus","text":"..."}',
    '- {"type":"set_mood","mood":"Happy 😊|Amazing 😍|Okay 😐|Tired 😴|Stressed 😤|Sad 😔"}',
    '- {"type":"add_habit","name":"..."} or {"type":"toggle_habit","query":"..."}',
    '- {"type":"add_goal","title":"...","deadline":"YYYY-MM-DD"}',
    '- {"type":"update_goal","query":"...","progress":50}',
    '- {"type":"add_transaction","txType":"expense|income","amount":500,"desc":"...","category":"Food & Drink|Study & Books|Transport|Bills & Rent|Shopping|Health|Income|Other"}',
    '- {"type":"add_reminder","text":"...","inMinutes":30}',
    '- {"type":"add_journal","text":"..."}',
    '- {"type":"add_timetable_row","time":"08:00 AM","task":"..."}',
    '- {"type":"bring_carryover"} | {"type":"refresh_weather"} | {"type":"undo"} | {"type":"sleep_luka"}',
    '- {"type":"navigate","page":"Home|Calendar|Progress|Habits|Goals|Journal|Mood|Money|Reminders|Profile"}',
    coachAddon,
    "",
    "LIVE USER CONTEXT:",
    ...contextLines,
  ].join("\n");
}

/**
 * Safely parses Luka's structured JSON response (even if wrapped in markdown ```json fences or extra text).
 */
export function parseLukaAiJsonResponse(rawContent) {
  const s = String(rawContent || "").trim();
  if (!s) return null;

  // Strip optional <think>...</think> reasoning blocks if a reasoning model emits them
  const stripped = s.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const fenced = stripped.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : stripped;

  const tryParse = (str) => {
    try {
      const obj = JSON.parse(str);
      if (obj && typeof obj.reply === "string") {
        let englishTip = null;
        if (obj.englishTip && typeof obj.englishTip === "object" && obj.englishTip.native) {
          englishTip = {
            native: String(obj.englishTip.native).replace(/\s+/g, " ").trim().slice(0, 180),
            why: String(obj.englishTip.why || "").replace(/\s+/g, " ").trim().slice(0, 160),
            drill: String(obj.englishTip.drill || obj.englishTip.native).replace(/\s+/g, " ").trim().slice(0, 160),
          };
        }
        const cleanReply = obj.reply.replace(/\s+/g, " ").trim().slice(0, 260);
        const inferredLang =
          obj.replyLang === "si" || obj.replyLang === "en"
            ? obj.replyLang
            : /[\u0D80-\u0DFF]/.test(cleanReply)
              ? "si"
              : "en";
        return {
          reply: cleanReply,
          replyLang: inferredLang,
          emotion: obj.emotion || "giggle",
          action: obj.action && typeof obj.action === "object" ? obj.action : { type: "none" },
          englishTip,
        };
      }
    } catch {
      return null;
    }
    return null;
  };

  const direct = tryParse(candidate);
  if (direct) return direct;

  const braceStart = candidate.indexOf("{");
  const braceEnd = candidate.lastIndexOf("}");
  if (braceStart >= 0 && braceEnd > braceStart) {
    const sliced = tryParse(candidate.slice(braceStart, braceEnd + 1));
    if (sliced) return sliced;
  }

  // Fallback: plain natural text reply
  const fallbackReply = stripped.replace(/\s+/g, " ").replace(/^["']|["']$/g, "").trim().slice(0, 260);
  return {
    reply: fallbackReply,
    replyLang: /[\u0D80-\u0DFF]/.test(fallbackReply) ? "si" : "en",
    emotion: "giggle",
    action: { type: "none" },
    englishTip: null,
  };
}

function buildOfflineSinhalaReply(q, state, ui, now) {
  const low = String(q || "").toLowerCase();
  const today = ui?.today || todayKey(now);
  const sum = getDaySummary(state, today, today);
  const intel = computeFullIntelligenceSnapshot(state, ui, now);

  if (/(දුක|මහන්සි|පීඩන|අඬ|බැහැ|duka|dukai|mahansi|kammali|kammeli|nidimatha|stress|tired|sad|give up)/.test(low)) {
    return "අනේ බය වෙන්න එපා, ටිකක් හුස්ම අරන් විවේක ගන්න — අමාරු දවස් ගෙවිලා යනවා, ලූකා හැමවෙලේම ඔයා ළඟ ඉන්නවා! 💜🐾";
  }
  if (/(සල්ලි|මුදල්|වියදම්|salli|viyadam|wiyadam|money|budget)/.test(low)) {
    return `මේ මාසේ ඉතිරිය ${formatLKR(intel.finance.currentBalance)} (ඉතිරි කිරීම ${intel.finance.savingsRate}%)! ඥානවන්ත විදිහට වියදම් බලන එක නියමයි! 💸✨`;
  }
  if (/(වතුර|wathura|watura|water)/.test(low)) {
    return `අද වතුර වීදුරු ${sum.water}/${state?.profile?.waterGoal || 8} බීලා තියෙන්නේ — දැන්ම තව වීදුරුවක් බොන්න! 💧🐾`;
  }
  if (/(කොහොමද|හලෝ|හායි|ආයුබෝවන්|kohomada|khmd|khmada|mkd|mokada|hi|hello)/.test(low)) {
    return `මියාව්! ලූකා නම් හොඳින් — ඔයා අද වැඩ ${sum.percent}% ඉවර කරලා තියෙන්නේ, සුපිරි! 🐾💜`;
  }
  return `ලූකා ඔයාගේ කතාව ඇහුවා! අද ප්‍රගතිය ${sum.percent}% — පොඩි පියවරක් ඉස්සරහට තියමු, අතහරින්න එපා! ✨🐾`;
}

async function callNvidiaApi({
  apiKey,
  model,
  messages,
  timeoutMs = 12000,
  win = typeof window !== "undefined" ? window : null,
  fetchFn = typeof fetch !== "undefined" ? fetch : null,
}) {
  const body = {
    model,
    messages,
    temperature: 0.72,
    top_p: 0.9,
    max_tokens: 300,
    stream: false,
  };
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  const CapHttp = win?.Capacitor?.Plugins?.CapacitorHttp;
  if (CapHttp && typeof CapHttp.post === "function") {
    const res = await CapHttp.post({
      url: NVIDIA_CHAT_URL,
      headers,
      data: body,
      connectTimeout: timeoutMs,
      readTimeout: timeoutMs,
    });
    if (res.status < 200 || res.status >= 300) {
      throw new Error(`NVIDIA HTTP ${res.status}`);
    }
    const payload = typeof res.data === "string" ? JSON.parse(res.data) : res.data;
    const text = payload?.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error("Empty NVIDIA reply");
    return text;
  }

  if (!fetchFn) throw new Error("No HTTP client available");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchFn(NVIDIA_CHAT_URL, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`NVIDIA HTTP ${res.status}`);
    const payload = await res.json();
    const text = payload?.choices?.[0]?.message?.content?.trim();
    if (!text) throw new Error("Empty NVIDIA reply");
    return text;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Unified Hidden-Assistant Smart Agent for Luka:
 * - Detects English vs Sinhala/Singlish automatically.
 * - Executes direct app commands (via NVIDIA AI JSON actions OR deterministic local parser!).
 * - Uses verified flagship NVIDIA NIM models (`qwen/qwen4-35b-a3b`, `google/gemma-3-12b-it`,
 *   `nvidia/nemotron-3.5-lightning-30b-a3b`) ONLY inside Android APK.
 * - Falls back seamlessly offline with full bilingual English + Sinhala support!
 */
export async function askLukaSmart(question, state, ui, opts = {}) {
  const win = opts.win ?? (typeof window !== "undefined" ? window : null);
  const now = opts.now ?? new Date();
  const store = opts.store || null;
  const spiritCtrl = opts.spiritCtrl || null;
  const qText = String(question || "").trim();
  const langProfile = detectLanguageProfile(qText);
  const lang = langProfile.lang;
  setLastUserLanguage(lang);

  // Check if user issued a direct deterministic app command first (instant fallback ready!)
  const localCmd = parseLocalVoiceOrTextCommand(qText);
  const localBrain = askLukaBrain(qText, state, ui, now);
  const coachProfile = getEnglishCoachProfile();
  const coachWanted = coachProfile.enabled || isEnglishCoachingRequest(qText);

  const runOfflineOrLocal = () => {
    if (localCmd && store) {
      const exec = executeLukaAgentAction(localCmd, store, spiritCtrl);
      if (exec.executed) {
        const brokenTip = coachWanted ? detectBrokenEnglishIssue(qText) : null;
        if (brokenTip) recordEnglishPractice(4, now);
        return {
          reply: lang === "si" ? exec.summarySi : exec.summaryEn,
          emotion: exec.emotion || "giggle",
          decision: null,
          actionExecuted: localCmd.type,
          englishTip: brokenTip,
          lang,
          langStyle: langProfile.style,
          poweredBy: "local",
        };
      }
    }
    if (coachWanted) {
      const coached = runOfflineEnglishCoach(qText, lang, opts.coachStrategy || null);
      if (coached) {
        return {
          reply: coached.reply,
          emotion: coached.emotion || "giggle",
          decision: null,
          actionExecuted: null,
          englishTip: coached.englishTip || null,
          lang,
          langStyle: langProfile.style,
          poweredBy: "local",
        };
      }
    }
    return {
      reply: lang === "si" ? buildOfflineSinhalaReply(qText, state, ui, now) : localBrain.reply,
      emotion: "giggle",
      decision: localBrain.decision,
      actionExecuted: null,
      englishTip: null,
      lang,
      langStyle: langProfile.style,
      poweredBy: "local",
    };
  };

  if (!isLukaNvidiaAiReady(win)) {
    return runOfflineOrLocal();
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return runOfflineOrLocal();
  }

  const apiKey = getSavedApkNvidiaKey();
  const promptInput = qText || (lang === "si" ? "මට අදට පොඩි උපදෙසක් දෙන්න!" : "Give me a quick smart tip or silly pep talk for today!");
  const systemPrompt = buildLukaAiSystemPrompt(state, ui, now, lang, qText);
  const messages = [
    { role: "system", content: systemPrompt },
    ...conversationHistory.slice(-10),
    { role: "user", content: promptInput },
  ];

  // Prioritize Gemma 3 whenever text is Sinhala, Singlish, OR contains Sinhala Unicode (including phonetic English in Sinhala script!),
  // and Qwen 4 35B-A3B for pure Latin English/Agentic commands!
  const models =
    lang === "si" || langProfile.hasSinhalaScript
      ? [
          APK_AI_CONFIG.sinhalaModel || "google/gemma-3-12b-it",
          APK_AI_CONFIG.model || "qwen/qwen4-35b-a3b",
          APK_AI_CONFIG.fallbackModel || "nvidia/nemotron-3.5-lightning-30b-a3b",
        ]
      : [
          APK_AI_CONFIG.model || "qwen/qwen4-35b-a3b",
          APK_AI_CONFIG.sinhalaModel || "google/gemma-3-12b-it",
          APK_AI_CONFIG.fallbackModel || "nvidia/nemotron-3.5-lightning-30b-a3b",
        ];

  for (const model of models) {
    try {
      const raw = await callNvidiaApi({
        apiKey,
        model,
        messages,
        win,
        fetchFn: opts.fetchFn,
      });
      const parsed = parseLukaAiJsonResponse(raw);
      if (!parsed || !parsed.reply) continue;

      // Execute AI-decided app action (or fallback local command if AI returned action: none on explicit command!)
      let actionToRun = parsed.action && parsed.action.type && parsed.action.type !== "none"
        ? parsed.action
        : localCmd;
      let actionExecuted = null;
      if (actionToRun && store) {
        const exec = executeLukaAgentAction(actionToRun, store, spiritCtrl);
        if (exec.executed) actionExecuted = actionToRun.type;
      }

      // Attach deterministic broken-English glow-up if AI omitted englishTip while Coach is ON
      let englishTip = parsed.englishTip || null;
      if (!englishTip && coachWanted && langProfile.isBrokenEnglish) {
        englishTip = detectBrokenEnglishIssue(qText);
      }
      if (englishTip) {
        recordEnglishPractice(6, now);
      }

      conversationHistory.push({ role: "user", content: promptInput });
      conversationHistory.push({ role: "assistant", content: parsed.reply });
      while (conversationHistory.length > 12) conversationHistory.shift();

      const resolvedLang = parsed.replyLang || (/[\u0D80-\u0DFF]/.test(parsed.reply) ? "si" : "en");
      setLastUserLanguage(resolvedLang);

      return {
        reply: parsed.reply,
        emotion: parsed.emotion || "giggle",
        decision: actionExecuted ? null : localBrain.decision || decideNextAction(state, ui),
        actionExecuted,
        englishTip,
        lang: resolvedLang,
        langStyle: langProfile.style,
        poweredBy: "nvidia-ai",
        model,
      };
    } catch {
      // Try next flagship model in cascade
    }
  }

  return runOfflineOrLocal();
}

/**
 * Occasional fresh spontaneous AI thought inside Android APK (45s cooldown, matches user's language!).
 */
export async function generateLukaAiIdleThought(state, ui, opts = {}) {
  const win = opts.win ?? (typeof window !== "undefined" ? window : null);
  if (!isLukaNvidiaAiReady(win)) return null;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return null;

  const nowMs = Date.now();
  if (!opts.force && nowMs - lastIdleAiCallAt < 45000) return null;
  lastIdleAiCallAt = nowMs;

  const lang = getLastUserLanguage();
  const systemPrompt = buildLukaAiSystemPrompt(state, ui, new Date(nowMs), lang);
  const messages = [
    { role: "system", content: systemPrompt },
    {
      role: "user",
      content:
        lang === "si"
          ? "පරිශීලකයා ටික වෙලාවක් නිශ්ශබ්දව ඉන්නවා. දැන් දවස ගැන හුරතල්, විහිළු හෝ දිරිමත් කරන කෙටි වාක්‍ය 1ක් JSON ආකාරයෙන් කියන්න."
          : "User has been quiet for a few seconds. Say ONE super short, silly-yet-clever spontaneous 1-sentence comment reacting to their day in the JSON format.",
    },
  ];

  try {
    const raw = await callNvidiaApi({
      apiKey: getSavedApkNvidiaKey(),
      model: lang === "si" ? APK_AI_CONFIG.sinhalaModel || "google/gemma-3-12b-it" : APK_AI_CONFIG.model || "qwen/qwen4-35b-a3b",
      messages,
      timeoutMs: 8500,
      win,
      fetchFn: opts.fetchFn,
    });
    const parsed = parseLukaAiJsonResponse(raw);
    if (!parsed?.reply) return null;
    return {
      id: `ai_idle_${nowMs}`,
      emotion: parsed.emotion || "giggle",
      text: parsed.reply,
      decision: decideNextAction(state, ui),
      lang,
      poweredBy: "nvidia-ai",
    };
  } catch {
    return null;
  }
}

export function clearLukaAiHistory() {
  conversationHistory.length = 0;
}
