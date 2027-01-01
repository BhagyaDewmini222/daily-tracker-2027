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
  executeLukaActionBatch,
  executeLukaAgentAction,
  parseLocalVoiceOrTextCommand,
} from "./lukaAgentActions.js";
import { detectLanguageProfile } from "./lukaVoice.js";
import { isNativeAndroidApk } from "./nativeAndroid.js";

export const NVIDIA_CHAT_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
const LOCAL_KEY_STORAGE = "my2027_apk_nvidia_key_v1";
const AI_ENABLED_STORAGE = "my2027_apk_nvidia_enabled_v1";
const LANG_PREF_STORAGE = "my2027_apk_luka_last_lang_v1";
const CHAT_HISTORY_STORAGE = "my2027_apk_luka_chat_v1";

function loadPersistedHistory() {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(CHAT_HISTORY_STORAGE);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.slice(-20);
      }
    }
  } catch {
    // ignore
  }
  return [];
}

function savePersistedHistory(list) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(CHAT_HISTORY_STORAGE, JSON.stringify(list.slice(-20)));
    }
  } catch {
    // ignore
  }
}

const conversationHistory = loadPersistedHistory();
let lastIdleAiCallAt = 0;

export function getLukaChatHistory() {
  return conversationHistory.slice();
}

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

function sanitizeApiKey(raw) {
  return String(raw || "").replace(/^["'\s]+|["'\s]+$/g, "");
}

export function getSavedApkNvidiaKey() {
  try {
    if (typeof localStorage !== "undefined") {
      const k = sanitizeApiKey(localStorage.getItem(LOCAL_KEY_STORAGE));
      if (k) return k;
    }
  } catch {
    // ignore
  }
  return sanitizeApiKey(APK_AI_CONFIG?.nvidiaApiKey);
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

  const routineList = (state.routine || [])
    .slice(0, 14)
    .map((r, i) => `[${i}] ${r.time || "Anytime"}: ${r.task}`)
    .join(" | ") || "empty";
  const quickList = (sum.quickTasks || [])
    .slice(0, 10)
    .map((q) => `${q.done ? "✓" : "○"} ${q.text}`)
    .join(" | ") || "none";
  const habitList = (state.habits || [])
    .slice(0, 10)
    .map((h) => h.name)
    .join(", ") || "none";
  const goalList = (state.goals || [])
    .slice(0, 8)
    .map((g) => `"${g.title}" (${g.progress}%${g.completed ? " done" : ""})`)
    .join(", ") || "none";
  const recentTxList = (state.transactions || [])
    .slice(-6)
    .map((t) => `${t.type === "income" ? "+" : "-"}Rs.${t.amount} ${t.desc}`)
    .join(" | ") || "none";
  const activeRemList = (state.reminders || [])
    .filter((r) => !r.done)
    .slice(0, 6)
    .map((r) => `"${r.text}" @${r.at}`)
    .join(" | ") || "none";

  const contextLines = [
    `User: ${name} | Local time: ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} | Date: ${today} (Selected: ${ui?.selectedDate || today}) | Active page: ${ui?.page || "Home"}`,
    `Today progress: ${sum.completed}/${sum.total} (${sum.percent}%) | Focus: "${sum.focus || "none"}" | Mood: ${sum.mood || "not logged"} | Water: ${sum.water}/${state?.profile?.waterGoal || 8}`,
    `Current Timetable: ${routineList}`,
    `Today Quick Tasks: ${quickList}`,
    `Habits: ${habitList} | At-risk tonight: ${intel.habits.mostAtRisk ? `"${intel.habits.mostAtRisk.name}" (${intel.habits.mostAtRisk.currentStreak}d)` : "none"}`,
    `Goals: ${goalList}`,
    `Finance (LKR): Balance ${formatLKR(intel.finance.currentBalance)} | Savings ${intel.finance.savingsRate}% | Recent: ${recentTxList}`,
    `Active Reminders: ${activeRemList}`,
    `Score & Momentum: Arcane ${arcane.score}/100 | Level ${lvl.level} | 14d Grade ${intel.momentum.grade} | Energy risk: ${intel.burnout.level} | Weather: ${weather}`,
  ];

  return [
    "You are LUKA — a genuinely intelligent, warm, funny, open-world AI companion (like ChatGPT / Gemini, wrapped in a playful witch's black-cat personality!) AND the full autonomous controller of the user's MY 2027 Android app.",
    "",
    "1. SIMPLE, NATURAL, HUMAN CHAT (ZERO MESSY WALLS OF TEXT!):",
    "- The user can talk to you about ANYTHING in the world — life, feelings, studies, jokes, English practice, advice, or just chatting — AND control everything in their MY 2027 app!",
    "- KEEP REPLIES CLEAN, SIMPLE & DIRECT (like a funny, smart bestie texting on WhatsApp, NOT a cluttered textbook!).",
    "- For normal chat, feelings, jokes, or app actions: reply in **1 to 2 simple, warm, punchy sentences** (under 30 words!). ZERO headings (`###`), ZERO bullet lists, ZERO extra fluff!",
    "- Only use 2–3 short simple bullets if the user specifically asks you to explain a topic, write something, or give steps — and keep every line clean and easy to read.",
    "",
    "2. FULL APP SUPER-AGENT (EXECUTE EVERY APP FUNCTION ON REQUEST!):",
    "- Whenever the user asks you to DO, CREATE, EDIT, DELETE, CHECK OFF, LOG, SEARCH, FILTER, OR OPEN anything in MY 2027 — IMMEDIATELY include the exact action object(s) in `actions: [...]`! You can chain multiple actions in one turn (e.g., add a habit + add a goal + log LKR expense + open page)!",
    "- NEVER pretend you did an app action without putting it inside `actions: [...]`! NEVER stall with clarifying questions before creating a timetable or item — execute immediately with smart defaults and invite them to tweak any detail!",
    "- For pure general chat/questions/advice with no app change requested, return `\"actions\": []`.",
    "",
    "3. LANGUAGE MIRRORING (ENGLISH, BROKEN ENGLISH, SINGLISH & SINHALA):",
    "- Understand broken English, typos, Sri Lankan Singlish ('khmd', 'mkd krnne', 'mt ada kammali bn', 'watura ekk dnna', '500k wiyadam una'), Sinhala (`සිංහල`), and English words phonetically spelled in Sinhala letters.",
    `- CURRENT TURN LANGUAGE RULE: ${
      userLang === "en" && !/[\u0D80-\u0DFF]/.test(userText)
        ? "This message is ENGLISH! You MUST set replyLang=\"en\" and write `reply` ONLY in natural ENGLISH — ignore the language of earlier turns!"
        : userLang === "si"
          ? "This message is SINHALA or SINGLISH! Reply in natural, fluent, warm Sri Lankan SINHALA (`සිංහල`, replyLang=\"si\") unless sounding out Sinhala letters reveals pure English words."
          : "Mirror the user's true language (replyLang=\"en\" for English, replyLang=\"si\" for Sinhala)."
    }`,
    "",
    "4. FULL APP ACTION CATALOG (RETURN STRICT JSON ONLY):",
    'Return ONLY valid JSON: {"replyLang":"en|si","reply":"<your full helpful conversational reply — markdown bullets & newlines allowed>","spoken":"<optional 1 short cute spoken summary if reply is long>","emotion":"giggle|comfort|friendly|purring|bothering","actions":[...],"englishTip":null}',
    "Available actions (use ALL of these whenever the user asks!):",
    '- Timetable: {"type":"create_timetable","rows":[{"time":"07:00 AM","task":"..."},...]} | {"type":"apply_timetable_template","template":"student|university|office|al_original"} | {"type":"add_timetable_row","time":"08:00 AM","task":"..."} | {"type":"edit_timetable_row","query":"...","index":0,"newTime":"09:00 AM","newTask":"..."} | {"type":"delete_timetable_row","query":"...","index":0} | {"type":"clear_timetable"} | {"type":"open_timetable_editor"}',
    '- Tasks & Checklist: {"type":"add_quick_task","text":"..."} | {"type":"complete_task","query":"..."} | {"type":"uncheck_task","query":"..."} | {"type":"complete_all_tasks"} | {"type":"edit_quick_task","query":"...","newText":"..."} | {"type":"delete_quick_task","query":"..."} | {"type":"reset_day_progress"} | {"type":"bring_carryover"}',
    '- Habits: {"type":"add_habit","name":"..."} | {"type":"toggle_habit","query":"..."} | {"type":"edit_habit","query":"...","newName":"..."} | {"type":"delete_habit","query":"..."}',
    '- Goals: {"type":"add_goal","title":"...","deadline":"YYYY-MM-DD"} | {"type":"update_goal","query":"...","progress":50,"title":"...","deadline":"YYYY-MM-DD"} | {"type":"toggle_goal_complete","query":"..."} | {"type":"delete_goal","query":"..."}',
    '- Money (LKR): {"type":"add_transaction","txType":"expense|income","amount":500,"desc":"...","category":"Food & Drink|Study & Books|Transport|Bills & Rent|Shopping|Health|Income|Other"} | {"type":"edit_transaction","query":"...","amount":600,"desc":"..."} | {"type":"delete_transaction","query":"..."} | {"type":"set_finance_filter","month":"all|YYYY-MM"}',
    '- Reminders: {"type":"add_reminder","text":"...","inMinutes":30} | {"type":"edit_reminder","query":"...","text":"...","inMinutes":60} | {"type":"complete_reminder","query":"..."} | {"type":"snooze_reminder","query":"...","minutes":15} | {"type":"delete_reminder","query":"..."} | {"type":"clear_completed_reminders"}',
    '- Journal & Mood: {"type":"add_journal","text":"...","mode":"append|replace"} | {"type":"set_journal_search","query":"..."} | {"type":"set_mood","mood":"Happy 😊|Amazing 😍|Okay 😐|Tired 😴|Stressed 😤|Sad 😔"} | {"type":"set_mood_filter","month":"all|YYYY-MM"}',
    '- Navigation, Dates & Insights: {"type":"navigate","page":"Home|Calendar|Progress|Habits|Goals|Journal|Mood|Money|Reminders|Profile"} | {"type":"go_back"} | {"type":"select_date","date":"today|tomorrow|yesterday|YYYY-MM-DD"} | {"type":"shift_calendar","delta":1|-1} | {"type":"shift_progress_month","delta":1|-1}',
    '- Daily, Profile & Settings: {"type":"add_water","delta":1} | {"type":"set_water","count":5} | {"type":"set_focus","text":"..."} | {"type":"update_profile","name":"...","waterGoal":8,"mobileDensity":"compact|cozy|large","ambientMotion":true} | {"type":"update_notifications","enabled":true,"hydrationNudges":true,"streakGuard":true,"eveningCheckin":true,"goalAlerts":true} | {"type":"set_cat_pose","pose":"perched|stargazing|curled"} | {"type":"refresh_weather"} | {"type":"undo"} | {"type":"sleep_luka"}',
    coachAddon,
    "",
    "LIVE USER WORKSPACE CONTEXT:",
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
        const cleanReply = obj.reply.replace(/\r\n/g, "\n").trim().slice(0, 2400);
        const rawSpoken =
          typeof obj.spoken === "string" && obj.spoken.trim()
            ? obj.spoken.replace(/\s+/g, " ").trim().slice(0, 240)
            : "";
        const hasSpeakableLetters = /[A-Za-z0-9\u0D80-\u0DFF]/.test(rawSpoken);
        const cleanSpoken = hasSpeakableLetters
          ? rawSpoken
          : cleanReply.length <= 220
            ? cleanReply
            : cleanReply.split(/\n+/).find((l) => /[A-Za-z0-9\u0D80-\u0DFF]/.test(l))?.slice(0, 220) || cleanReply.slice(0, 220);
        const inferredLang =
          obj.replyLang === "si" || obj.replyLang === "en"
            ? obj.replyLang
            : /[\u0D80-\u0DFF]/.test(cleanReply)
              ? "si"
              : "en";
        const actionsList = Array.isArray(obj.actions)
          ? obj.actions.filter((a) => a && typeof a === "object" && a.type && a.type !== "none")
          : obj.action && typeof obj.action === "object" && obj.action.type && obj.action.type !== "none"
            ? [obj.action]
            : [];
        return {
          reply: cleanReply,
          spoken: cleanSpoken,
          replyLang: inferredLang,
          emotion: obj.emotion || "giggle",
          action: actionsList[0] || { type: "none" },
          actions: actionsList,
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

  // Fallback: plain natural text reply (preserves full Gemini/ChatGPT formatting!)
  const fallbackReply = stripped.replace(/\r\n/g, "\n").replace(/^["']|["']$/g, "").trim().slice(0, 2400);
  return {
    reply: fallbackReply,
    spoken: fallbackReply.split(/\n+/)[0].slice(0, 220),
    replyLang: /[\u0D80-\u0DFF]/.test(fallbackReply) ? "si" : "en",
    emotion: "giggle",
    action: { type: "none" },
    actions: [],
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
  const offlineLines = [
    `ලූකා දැන් Offline මෝඩ් එකේ ඉන්නේ! අද ප්‍රගතිය ${sum.percent}% — පොඩි පියවරක් ඉස්සරහට තියමු! ✨🐾`,
    `ඉන්ටර්නෙට් ටිකක් ස්ලෝ වගේ — ඒත් ලූකා ඔයා ළඟමයි! අද වැඩ ${sum.completed}/${sum.total} ඉවරයි! 💜🐾`,
    `අද ප්‍රගතිය ${sum.percent}%! තව එක පොඩි වැඩක් ඉවර කරමුද? ලූකා ඔයාට චියර් කරනවා! 🔥🐾`,
  ];
  return offlineLines[Math.floor(Math.random() * offlineLines.length)];
}

async function callNvidiaApi({
  apiKey,
  model,
  messages,
  timeoutMs = 24000,
  win = typeof window !== "undefined" ? window : null,
  fetchFn = typeof fetch !== "undefined" ? fetch : null,
}) {
  // CRITICAL: `chat_template_kwargs: { enable_thinking: false }` prevents Nemotron Ultra 550B & Qwen 4
  // from burning max_tokens inside hidden reasoning_content and returning empty content!
  const body = {
    model,
    chat_template_kwargs: { enable_thinking: false },
    messages,
    temperature: 0.72,
    top_p: 0.9,
    max_tokens: 580,
    stream: false,
  };
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  const extractContent = (payload) => {
    const msg = payload?.choices?.[0]?.message;
    const text = typeof msg?.content === "string" ? msg.content.trim() : "";
    if (text) return text;
    return "";
  };

  const errors = [];

  // Transport 1 (Primary in APK): Direct Native Android HttpsURLConnection (`LukaSpeech.postJson`)
  // 100% immune to WebView CORS and CapacitorHttp JSValue serialization issues!
  const LukaNative = win?.Capacitor?.Plugins?.LukaSpeech;
  if (LukaNative && typeof LukaNative.postJson === "function") {
    try {
      const res = await LukaNative.postJson({
        url: NVIDIA_CHAT_URL,
        apiKey,
        bodyJson: JSON.stringify(body),
        timeoutMs,
      });
      if (res.status >= 200 && res.status < 300) {
        const payload = typeof res.body === "string" ? JSON.parse(res.body) : res.body;
        const text = extractContent(payload);
        if (text) return text;
        errors.push("NativeHTTP empty content");
      } else {
        errors.push(`NativeHTTP ${res.status}`);
      }
    } catch (err) {
      errors.push(`NativeHTTP ${err?.message || "err"}`);
    }
  }

  // Transport 2: Direct `Capacitor.nativePromise('CapacitorHttp', 'request', ...)`
  if (win?.Capacitor && typeof win.Capacitor.nativePromise === "function") {
    try {
      const res = await win.Capacitor.nativePromise("CapacitorHttp", "request", {
        url: NVIDIA_CHAT_URL,
        method: "POST",
        headers,
        data: body,
        dataType: "json",
        connectTimeout: timeoutMs,
        readTimeout: timeoutMs,
      });
      if (res.status >= 200 && res.status < 300) {
        const payload = typeof res.data === "string" ? JSON.parse(res.data) : res.data;
        const text = extractContent(payload);
        if (text) return text;
        errors.push("CapNative empty content");
      } else {
        errors.push(`CapNative HTTP ${res.status}`);
      }
    } catch (err) {
      errors.push(`CapNative ${err?.message || "err"}`);
    }
  }

  // Transport 3: `Capacitor.Plugins.CapacitorHttp.post(...)`
  const CapHttp = win?.Capacitor?.Plugins?.CapacitorHttp;
  if (CapHttp && typeof CapHttp.post === "function") {
    try {
      const res = await CapHttp.post({
        url: NVIDIA_CHAT_URL,
        headers,
        data: body,
        dataType: "json",
        connectTimeout: timeoutMs,
        readTimeout: timeoutMs,
      });
      if (res.status >= 200 && res.status < 300) {
        const payload = typeof res.data === "string" ? JSON.parse(res.data) : res.data;
        const text = extractContent(payload);
        if (text) return text;
        errors.push("CapHttp empty content");
      } else {
        errors.push(`CapHttp HTTP ${res.status}`);
      }
    } catch (err) {
      errors.push(`CapHttp ${err?.message || "err"}`);
    }
  }

  // Transport 4: Standard fetch (works in Node tests & CORS-enabled environments)
  if (fetchFn) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchFn(NVIDIA_CHAT_URL, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (res.ok) {
        const payload = await res.json();
        const text = extractContent(payload);
        if (text) return text;
        errors.push("Fetch empty content");
      } else {
        errors.push(`Fetch HTTP ${res.status}`);
      }
    } catch (err) {
      errors.push(`Fetch ${err?.message || "err"}`);
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error(errors.join(" | ") || "NVIDIA request failed");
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

  const runOfflineOrLocal = (aiDiagnostic = "") => {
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
          aiDiagnostic,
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
          aiDiagnostic,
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
      aiDiagnostic,
    };
  };

  if (!isLukaNvidiaAiReady(win)) {
    const reason = !isNativeAndroidApk(win)
      ? "Web mode"
      : !isApkNvidiaAiEnabled()
        ? "AI toggled off in Settings"
        : "No AI key (install MY-2027-WitchCat-AI.apk or paste key in Settings)";
    return runOfflineOrLocal(reason);
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return runOfflineOrLocal("Offline (no internet)");
  }

  const apiKey = getSavedApkNvidiaKey();
  const promptInput = qText || (lang === "si" ? "මට අදට පොඩි උපදෙසක් දෙන්න!" : "Give me a quick smart tip or silly pep talk for today!");
  const systemPrompt = buildLukaAiSystemPrompt(state, ui, now, lang, qText);
  const messages = [
    { role: "system", content: systemPrompt },
    ...conversationHistory.slice(-10),
    { role: "user", content: promptInput },
  ];

  // Dual-Frontier Verified Live NVIDIA Stack:
  // - English & General ChatGPT/Gemini Powerhouse: `nvidia/nemotron-3-ultra-550b-a55b` (550B Ultra!)
  // - Sinhala & Singlish Specialist: `qwen/qwen4-35b-a3b` (best fluent natural Sinhala!)
  // - Reliable Backup: `nvidia/nemotron-3.5-super-vl-120b-a12b` (120B Super)
  const rawModels =
    lang === "si" || langProfile.hasSinhalaScript
      ? [
          APK_AI_CONFIG.sinhalaModel || "qwen/qwen4-35b-a3b",
          APK_AI_CONFIG.model || "nvidia/nemotron-3-ultra-550b-a55b",
          APK_AI_CONFIG.fallbackModel || "nvidia/nemotron-3.5-super-vl-120b-a12b",
        ]
      : [
          APK_AI_CONFIG.model || "nvidia/nemotron-3-ultra-550b-a55b",
          APK_AI_CONFIG.sinhalaModel || "qwen/qwen4-35b-a3b",
          APK_AI_CONFIG.fallbackModel || "nvidia/nemotron-3.5-super-vl-120b-a12b",
        ];
  const models = [...new Set(rawModels.filter(Boolean))];

  let lastErr = "";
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
      if (!parsed || !parsed.reply) {
        lastErr = `${model}: empty parse`;
        continue;
      }

      // Execute ALL AI-decided app actions in sequence (or fallback local command if AI returned empty actions!)
      const actionsToRun =
        parsed.actions && parsed.actions.length > 0
          ? parsed.actions
          : localCmd
            ? [localCmd]
            : [];
      let actionExecuted = null;
      let actionsExecuted = [];
      if (actionsToRun.length > 0 && store) {
        const batch = executeLukaActionBatch(actionsToRun, store, spiritCtrl);
        if (batch.executed) {
          actionsExecuted = batch.executedTypes;
          actionExecuted = batch.executedTypes[0];
        }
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
      while (conversationHistory.length > 20) conversationHistory.shift();
      savePersistedHistory(conversationHistory);

      const resolvedLang = parsed.replyLang || (/[\u0D80-\u0DFF]/.test(parsed.reply) ? "si" : "en");
      setLastUserLanguage(resolvedLang);

      return {
        reply: parsed.reply,
        spoken: parsed.spoken || parsed.reply,
        emotion: parsed.emotion || "giggle",
        decision: actionExecuted ? null : localBrain.decision || decideNextAction(state, ui),
        actionExecuted,
        actionsExecuted,
        englishTip,
        lang: resolvedLang,
        langStyle: langProfile.style,
        poweredBy: "nvidia-ai",
        model,
      };
    } catch (err) {
      lastErr = `${model}: ${err?.message || "failed"}`;
    }
  }

  return runOfflineOrLocal(lastErr || "AI unavailable");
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
      model: APK_AI_CONFIG.model || "qwen/qwen4-35b-a3b",
      messages,
      timeoutMs: 12000,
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
  savePersistedHistory([]);
}
