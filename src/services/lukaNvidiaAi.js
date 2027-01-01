/**
 * Luka's APK-Only Universal Multi-Provider Single-Key Intelligent Agent Brain.
 * - Strictly active ONLY inside the standalone Android APK (`isNativeAndroidApk() === true`).
 *   Zero AI calls or personal keys on the public web site!
 * - Supports ONE active API key at a time from ANY major provider, automatically detecting
 *   the provider and selecting the optimal fast, bilingual (English + Sinhala/Singlish),
 *   JSON-agent model:
 *   1. NVIDIA NIM (`nvapi-...`)     -> `nvidia/nemotron-3-ultra-550b-a55b` + `qwen/qwen4-35b-a3b` (Sinhala)
 *   2. Google AI / Gemini (`AIza...`) -> `gemini-2.5-flash` (fallback `gemini-2.0-flash`)
 *   3. OpenAI (`sk-proj-...`/`sk-...`) -> `gpt-4.1-mini` (fallback `gpt-4o-mini`)
 *   4. DeepSeek (`sk-<32 hex>`)     -> `deepseek-chat` (fallback `deepseek-reasoner`)
 *   5. Anthropic Claude (`sk-ant-...`) -> `claude-sonnet-4-20250514` (fallback `claude-3-5-haiku-20241022`)
 *   6. xAI Grok (`xai-...`)         -> `grok-3-mini` (fallback `grok-3-latest`)
 * - Smart OpenAI <-> DeepSeek `sk-` auto-cross-probe on HTTP 401/403 so any `sk-...` key works effortlessly!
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
const PROVIDER_PREF_STORAGE = "my2027_apk_ai_provider_v1";
const AI_ENABLED_STORAGE = "my2027_apk_nvidia_enabled_v1";
const LANG_PREF_STORAGE = "my2027_apk_luka_last_lang_v1";
const CHAT_HISTORY_STORAGE = "my2027_apk_luka_chat_v1";
const DISCONNECTED_SENTINEL = "__DISCONNECTED__";

/**
 * Curated Multi-Provider Optimal Model Registry for Luka (Fast + Smart + Bilingual + Strict JSON).
 */
export const AI_PROVIDERS = {
  nvidia: {
    id: "nvidia",
    name: "NVIDIA NIM",
    shortBadge: "550B",
    protocol: "openai",
    endpoint: NVIDIA_CHAT_URL,
    primaryModel: APK_AI_CONFIG?.model || "nvidia/nemotron-3-ultra-550b-a55b",
    sinhalaModel: APK_AI_CONFIG?.sinhalaModel || "qwen/qwen4-35b-a3b",
    fallbackModel: APK_AI_CONFIG?.fallbackModel || "nvidia/nemotron-3.5-super-vl-120b-a12b",
    disableThinkingKwarg: true,
    keyHint: "nvapi-...",
  },
  google: {
    id: "google",
    name: "Google AI (Gemini)",
    shortBadge: "Gemini",
    protocol: "gemini",
    endpoint: "https://generativelanguage.googleapis.com/v1beta/models",
    primaryModel: "gemini-2.5-flash",
    sinhalaModel: "gemini-2.5-flash",
    fallbackModel: "gemini-2.0-flash",
    keyHint: "AIza...",
  },
  openai: {
    id: "openai",
    name: "OpenAI",
    shortBadge: "GPT",
    protocol: "openai",
    endpoint: "https://api.openai.com/v1/chat/completions",
    primaryModel: "gpt-4.1-mini",
    sinhalaModel: "gpt-4.1-mini",
    fallbackModel: "gpt-4o-mini",
    keyHint: "sk-proj-...",
  },
  deepseek: {
    id: "deepseek",
    name: "DeepSeek",
    shortBadge: "DeepSeek",
    protocol: "openai",
    endpoint: "https://api.deepseek.com/chat/completions",
    primaryModel: "deepseek-chat",
    sinhalaModel: "deepseek-chat",
    fallbackModel: "deepseek-reasoner",
    keyHint: "sk-... (32 hex)",
  },
  claude: {
    id: "claude",
    name: "Anthropic Claude",
    shortBadge: "Claude",
    protocol: "anthropic",
    endpoint: "https://api.anthropic.com/v1/messages",
    primaryModel: "claude-sonnet-4-20250514",
    sinhalaModel: "claude-sonnet-4-20250514",
    fallbackModel: "claude-3-5-haiku-20241022",
    keyHint: "sk-ant-...",
  },
  grok: {
    id: "grok",
    name: "xAI Grok",
    shortBadge: "Grok",
    protocol: "openai",
    endpoint: "https://api.x.ai/v1/chat/completions",
    primaryModel: "grok-3-mini",
    sinhalaModel: "grok-3-latest",
    fallbackModel: "grok-3-latest",
    keyHint: "xai-...",
  },
};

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

/**
 * Automatically detects the AI provider & assigns the optimal model from a single API key!
 * Unambiguous prefixes (`nvapi-`, `AIza`, `sk-ant-`, `xai-`, `sk-proj-`) ALWAYS route cleanly.
 * Ambiguous `sk-` keys honor an optional `preferredProvider` (`deepseek` vs `openai`), otherwise
 * detect 32-char lowercase hex as DeepSeek and everything else as OpenAI (with automatic cross-probe!).
 */
export function detectAiProviderFromKey(rawKey, preferredProvider = "auto") {
  const key = sanitizeApiKey(rawKey);
  if (!key || key === DISCONNECTED_SENTINEL || key.length < 16) return null;

  if (key.startsWith("nvapi-")) return AI_PROVIDERS.nvidia;
  if (key.startsWith("AIza")) return AI_PROVIDERS.google;
  if (key.startsWith("sk-ant-")) return AI_PROVIDERS.claude;
  if (key.startsWith("xai-")) return AI_PROVIDERS.grok;

  if (key.startsWith("sk-proj-") || key.startsWith("sk-svcacct-") || key.startsWith("sk-admin-")) {
    return AI_PROVIDERS.openai;
  }

  if (key.startsWith("sk-")) {
    if (preferredProvider === "deepseek") return AI_PROVIDERS.deepseek;
    if (preferredProvider === "openai") return AI_PROVIDERS.openai;
    // DeepSeek API keys are characteristically `sk-` + 32 lowercase hex chars
    if (/^sk-[a-f0-9]{32}$/.test(key)) return AI_PROVIDERS.deepseek;
    return AI_PROVIDERS.openai;
  }

  // Fallback if user explicitly chose a provider for an unusual enterprise key format
  if (preferredProvider && preferredProvider !== "auto" && AI_PROVIDERS[preferredProvider]) {
    return AI_PROVIDERS[preferredProvider];
  }
  return null;
}

export function getSavedApkAiProviderPref() {
  try {
    if (typeof localStorage !== "undefined") {
      const p = localStorage.getItem(PROVIDER_PREF_STORAGE);
      if (p && (p === "auto" || AI_PROVIDERS[p])) return p;
    }
  } catch {
    // ignore
  }
  return "auto";
}

export function setSavedApkAiProviderPref(pref = "auto") {
  const clean = pref && (pref === "auto" || AI_PROVIDERS[pref]) ? pref : "auto";
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(PROVIDER_PREF_STORAGE, clean);
    }
  } catch {
    // ignore
  }
  return clean;
}

/**
 * Returns the ONE currently active API key (user-saved single key takes priority over built-in APK key).
 */
export function getSavedApkAiKey() {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(LOCAL_KEY_STORAGE);
      if (raw === DISCONNECTED_SENTINEL) return "";
      const k = sanitizeApiKey(raw);
      if (k) return k;
    }
  } catch {
    // ignore
  }
  return sanitizeApiKey(APK_AI_CONFIG?.nvidiaApiKey);
}

/**
 * Connects ONE active API key (replacing any previous key — never multiple keys at once!).
 * Passing empty string clears custom override (reverting to built-in APK key if present).
 */
export function setSavedApkAiKey(key, providerPref = "auto") {
  try {
    if (typeof localStorage !== "undefined") {
      const clean = sanitizeApiKey(key);
      if (clean) {
        localStorage.setItem(LOCAL_KEY_STORAGE, clean);
        const detected = detectAiProviderFromKey(clean, providerPref);
        if (detected) {
          // Only persist explicit provider hint for ambiguous sk- keys; keep "auto" for unambiguous prefixes
          const savePref =
            clean.startsWith("sk-") && !clean.startsWith("sk-ant-") && !clean.startsWith("sk-proj-") && providerPref !== "auto"
              ? providerPref
              : "auto";
          setSavedApkAiProviderPref(savePref);
        }
      } else {
        localStorage.removeItem(LOCAL_KEY_STORAGE);
        setSavedApkAiProviderPref("auto");
      }
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

/**
 * Explicitly disconnects the active key (even if a built-in key was bundled in the APK).
 */
export function disconnectApkAiKey() {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(LOCAL_KEY_STORAGE, DISCONNECTED_SENTINEL);
      setSavedApkAiProviderPref("auto");
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

export function hasCustomSavedApkKey() {
  try {
    if (typeof localStorage !== "undefined") {
      const raw = localStorage.getItem(LOCAL_KEY_STORAGE);
      return Boolean(raw && raw !== DISCONNECTED_SENTINEL && sanitizeApiKey(raw).length >= 16);
    }
  } catch {
    // ignore
  }
  return false;
}

export function getActiveAiProviderInfo() {
  const key = getSavedApkAiKey();
  const pref = getSavedApkAiProviderPref();
  const provider = detectAiProviderFromKey(key, pref);
  if (!provider) return null;
  const masked =
    key.length > 10 ? `${key.slice(0, 6)}•••${key.slice(-4)}` : "••••";
  return {
    ...provider,
    maskedKey: masked,
    isBuiltIn: !hasCustomSavedApkKey() && Boolean(sanitizeApiKey(APK_AI_CONFIG?.nvidiaApiKey)),
  };
}

// Backward-compatible aliases so existing imports & tests stay 100% green
export const getSavedApkNvidiaKey = getSavedApkAiKey;
export const setSavedApkNvidiaKey = (key) => setSavedApkAiKey(key, "auto");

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
  const key = getSavedApkAiKey();
  return Boolean(detectAiProviderFromKey(key, getSavedApkAiProviderPref()));
}

export const isLukaAiReady = isLukaNvidiaAiReady;

export function buildLukaAiSystemPrompt(state, ui, now = new Date(), userLang = "en", userText = "") {
  const today = ui?.today || todayKey(now);
  const sum = getDaySummary(state, today, today);
  const arcane = computeArcaneScore(state, today, today);
  const lvl = computeUserLevel(state);
  const intel = computeFullIntelligenceSnapshot(state, ui, now);
  const name = state?.profile?.name || "Queen";
  const weather =
    ui?.weather?.status === "ready" && ui.weather.data
      ? `${ui.weather.data.tempC}°C ${ui.weather.data.description}${ui.weather.data.city ? ` in ${ui.weather.data.city}` : ""}`
      : "unknown";
  const coachAddon = buildEnglishCoachPromptAddon(userText, userLang);

  const routineList =
    (state.routine || [])
      .slice(0, 14)
      .map((r, i) => `[${i}] ${r.time || "Anytime"}: ${r.task}`)
      .join(" | ") || "empty";
  const quickList =
    (sum.quickTasks || [])
      .slice(0, 10)
      .map((q) => `${q.done ? "✓" : "○"} ${q.text}`)
      .join(" | ") || "none";
  const habitList =
    (state.habits || [])
      .slice(0, 10)
      .map((h) => h.name)
      .join(", ") || "none";
  const goalList =
    (state.goals || [])
      .slice(0, 8)
      .map((g) => `"${g.title}" (${g.progress}%${g.completed ? " done" : ""})`)
      .join(", ") || "none";
  const recentTxList =
    (state.transactions || [])
      .slice(-6)
      .map((t) => `${t.type === "income" ? "+" : "-"}Rs.${t.amount} ${t.desc}`)
      .join(" | ") || "none";
  const activeRemList =
    (state.reminders || [])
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
            : cleanReply.split(/\n+/).find((l) => /[A-Za-z0-9\u0D80-\u0DFF]/.test(l))?.slice(0, 220) ||
              cleanReply.slice(0, 220);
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

/**
 * Builds the exact HTTP request `{ url, headers, body, extractContent }` for any supported AI provider.
 */
export function buildProviderRequest({ provider, apiKey, model, messages }) {
  const sysMsg = messages.find((m) => m.role === "system")?.content || "";
  const chatTurns = messages.filter((m) => m.role !== "system");

  if (provider.protocol === "gemini") {
    const url = `${provider.endpoint}/${encodeURIComponent(model)}:generateContent`;
    const headers = {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    };
    const contents = chatTurns.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: String(m.content || "") }],
    }));
    const generationConfig = {
      temperature: 0.72,
      topP: 0.9,
      maxOutputTokens: 640,
    };
    if (/2\.5/.test(model)) {
      generationConfig.thinkingConfig = { thinkingBudget: 0 };
    }
    const body = {
      systemInstruction: { parts: [{ text: sysMsg }] },
      contents,
      generationConfig,
    };
    const extractContent = (payload) => {
      const parts = payload?.candidates?.[0]?.content?.parts;
      if (!Array.isArray(parts)) return "";
      return parts
        .map((p) => (typeof p?.text === "string" ? p.text : ""))
        .join("")
        .trim();
    };
    return { url, headers, body, extractContent };
  }

  if (provider.protocol === "anthropic") {
    const url = provider.endpoint;
    const headers = {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    };
    // Anthropic requires strictly alternating user/assistant turns starting with user
    const normalized = [];
    for (const m of chatTurns) {
      const role = m.role === "assistant" ? "assistant" : "user";
      const content = String(m.content || "").trim();
      if (!content) continue;
      if (normalized.length === 0 && role === "assistant") continue;
      if (normalized.length > 0 && normalized[normalized.length - 1].role === role) {
        normalized[normalized.length - 1].content += `\n${content}`;
      } else {
        normalized.push({ role, content });
      }
    }
    const body = {
      model,
      system: sysMsg,
      messages: normalized.length ? normalized : [{ role: "user", content: "Hi Luka!" }],
      temperature: 0.72,
      max_tokens: 640,
    };
    const extractContent = (payload) => {
      const blocks = payload?.content;
      if (!Array.isArray(blocks)) return "";
      return blocks
        .filter((b) => b?.type === "text" && typeof b?.text === "string")
        .map((b) => b.text)
        .join("")
        .trim();
    };
    return { url, headers, body, extractContent };
  }

  // OpenAI-compatible protocol: NVIDIA NIM, OpenAI, DeepSeek, xAI Grok
  const url = provider.endpoint;
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  const body = {
    model,
    messages,
    temperature: 0.72,
    top_p: 0.9,
    max_tokens: 600,
    stream: false,
  };
  if (provider.disableThinkingKwarg) {
    body.chat_template_kwargs = { enable_thinking: false };
  }
  const extractContent = (payload) => {
    const raw = payload?.choices?.[0]?.message?.content;
    return typeof raw === "string" ? raw.trim() : "";
  };
  return { url, headers, body, extractContent };
}

async function callAiProviderApi({
  provider,
  apiKey,
  model,
  messages,
  timeoutMs = 24000,
  win = typeof window !== "undefined" ? window : null,
  fetchFn = typeof fetch !== "undefined" ? fetch : null,
}) {
  const { url, headers, body, extractContent } = buildProviderRequest({
    provider,
    apiKey,
    model,
    messages,
  });
  const errors = [];
  let lastHttpStatus = 0;

  // Transport 1 (Android APK PRIMARY): Direct native Java HTTPS (`LukaSpeech.postJson`) — zero CORS!
  const LukaNative = win?.Capacitor?.Plugins?.LukaSpeech;
  if (LukaNative && typeof LukaNative.postJson === "function") {
    try {
      const res = await LukaNative.postJson({
        url,
        apiKey: provider.protocol === "openai" ? apiKey : "",
        headers,
        bodyJson: JSON.stringify(body),
        timeoutMs,
      });
      lastHttpStatus = Number(res?.status) || 0;
      if (lastHttpStatus >= 200 && lastHttpStatus < 300) {
        const payload = typeof res.body === "string" ? JSON.parse(res.body) : res.body;
        const text = extractContent(payload);
        if (text) return text;
        errors.push("NativeHTTP empty content");
      } else {
        errors.push(`NativeHTTP ${lastHttpStatus}`);
      }
    } catch (err) {
      errors.push(`NativeHTTP ${err?.message || "err"}`);
    }
  }

  // Transport 2: Direct `Capacitor.nativePromise('CapacitorHttp', 'request', ...)`
  if (win?.Capacitor && typeof win.Capacitor.nativePromise === "function" && lastHttpStatus !== 401 && lastHttpStatus !== 403) {
    try {
      const res = await win.Capacitor.nativePromise("CapacitorHttp", "request", {
        url,
        method: "POST",
        headers,
        data: body,
        dataType: "json",
        connectTimeout: timeoutMs,
        readTimeout: timeoutMs,
      });
      lastHttpStatus = Number(res?.status) || 0;
      if (lastHttpStatus >= 200 && lastHttpStatus < 300) {
        const payload = typeof res.data === "string" ? JSON.parse(res.data) : res.data;
        const text = extractContent(payload);
        if (text) return text;
        errors.push("CapNative empty content");
      } else {
        errors.push(`CapNative HTTP ${lastHttpStatus}`);
      }
    } catch (err) {
      errors.push(`CapNative ${err?.message || "err"}`);
    }
  }

  // Transport 3: `Capacitor.Plugins.CapacitorHttp.post(...)`
  const CapHttp = win?.Capacitor?.Plugins?.CapacitorHttp;
  if (CapHttp && typeof CapHttp.post === "function" && lastHttpStatus !== 401 && lastHttpStatus !== 403) {
    try {
      const res = await CapHttp.post({
        url,
        headers,
        data: body,
        dataType: "json",
        connectTimeout: timeoutMs,
        readTimeout: timeoutMs,
      });
      lastHttpStatus = Number(res?.status) || 0;
      if (lastHttpStatus >= 200 && lastHttpStatus < 300) {
        const payload = typeof res.data === "string" ? JSON.parse(res.data) : res.data;
        const text = extractContent(payload);
        if (text) return text;
        errors.push("CapHttp empty content");
      } else {
        errors.push(`CapHttp HTTP ${lastHttpStatus}`);
      }
    } catch (err) {
      errors.push(`CapHttp ${err?.message || "err"}`);
    }
  }

  // Transport 4: Standard fetch (works in Node tests & CORS-enabled environments)
  if (fetchFn && lastHttpStatus !== 401 && lastHttpStatus !== 403) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchFn(url, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      lastHttpStatus = Number(res?.status) || 0;
      if (res.ok) {
        const payload = await res.json();
        const text = extractContent(payload);
        if (text) return text;
        errors.push("Fetch empty content");
      } else {
        errors.push(`Fetch HTTP ${lastHttpStatus}`);
      }
    } catch (err) {
      errors.push(`Fetch ${err?.message || "err"}`);
    } finally {
      clearTimeout(timer);
    }
  }

  const errObj = new Error(errors.join(" | ") || `${provider.name} request failed`);
  errObj.httpStatus = lastHttpStatus;
  throw errObj;
}

function getProviderModelOrder(provider, lang, hasSinhalaScript) {
  const list =
    lang === "si" || hasSinhalaScript
      ? [provider.sinhalaModel, provider.primaryModel, provider.fallbackModel]
      : [provider.primaryModel, provider.sinhalaModel, provider.fallbackModel];
  return [...new Set(list.filter(Boolean))];
}

/**
 * Unified Multi-Provider Hidden-Assistant Smart Agent for Luka:
 * - Automatically uses the ONE connected API key (NVIDIA, Google Gemini, OpenAI, DeepSeek, Claude, or Grok)
 *   and selects the optimal model for English, Singlish, or Sinhala.
 * - Cross-probes OpenAI <-> DeepSeek automatically if an ambiguous `sk-...` key returns HTTP 401/403!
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
        : "No AI key connected (paste any Gemini, OpenAI, DeepSeek, Claude, Grok, or NVIDIA key in Settings)";
    return runOfflineOrLocal(reason);
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return runOfflineOrLocal("Offline (no internet)");
  }

  const apiKey = getSavedApkAiKey();
  const pref = getSavedApkAiProviderPref();
  const primaryProvider = detectAiProviderFromKey(apiKey, pref);
  if (!primaryProvider) {
    return runOfflineOrLocal("Unrecognized API key format — choose provider or paste a valid key");
  }

  // If ambiguous `sk-...` key fails auth on OpenAI or DeepSeek, automatically cross-probe the sibling!
  const candidateProviders = [primaryProvider];
  const isAmbiguousSk =
    apiKey.startsWith("sk-") && !apiKey.startsWith("sk-ant-") && !apiKey.startsWith("sk-proj-");
  if (isAmbiguousSk && pref === "auto") {
    if (primaryProvider.id === "openai") candidateProviders.push(AI_PROVIDERS.deepseek);
    else if (primaryProvider.id === "deepseek") candidateProviders.push(AI_PROVIDERS.openai);
  }

  const promptInput =
    qText ||
    (lang === "si"
      ? "මට අදට පොඩි උපදෙසක් දෙන්න!"
      : "Give me a quick smart tip or silly pep talk for today!");
  const systemPrompt = buildLukaAiSystemPrompt(state, ui, now, lang, qText);
  const messages = [
    { role: "system", content: systemPrompt },
    ...conversationHistory.slice(-10),
    { role: "user", content: promptInput },
  ];

  let lastErr = "";
  for (const provider of candidateProviders) {
    const models = getProviderModelOrder(provider, lang, langProfile.hasSinhalaScript);
    let authRejected = false;

    for (const model of models) {
      try {
        const raw = await callAiProviderApi({
          provider,
          apiKey,
          model,
          messages,
          win,
          fetchFn: opts.fetchFn,
        });
        const parsed = parseLukaAiJsonResponse(raw);
        if (!parsed || !parsed.reply) {
          lastErr = `${provider.name} (${model}): empty parse`;
          continue;
        }

        // If cross-probing discovered the true sibling provider for an `sk-` key, persist it!
        if (provider.id !== primaryProvider.id) {
          setSavedApkAiProviderPref(provider.id);
        }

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
          providerId: provider.id,
          providerName: provider.name,
          model,
        };
      } catch (err) {
        lastErr = `${provider.name} (${model}): ${err?.message || "failed"}`;
        if (err?.httpStatus === 401 || err?.httpStatus === 403) {
          authRejected = true;
          break; // No point retrying other models on the same provider if API key was rejected!
        }
      }
    }

    if (!authRejected) break;
  }

  return runOfflineOrLocal(lastErr || "AI unavailable");
}

/**
 * Occasional fresh spontaneous AI thought inside Android APK (45s cooldown, uses active single provider!).
 */
export async function generateLukaAiIdleThought(state, ui, opts = {}) {
  const win = opts.win ?? (typeof window !== "undefined" ? window : null);
  if (!isLukaNvidiaAiReady(win)) return null;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return null;

  const nowMs = Date.now();
  if (!opts.force && nowMs - lastIdleAiCallAt < 45000) return null;
  lastIdleAiCallAt = nowMs;

  const apiKey = getSavedApkAiKey();
  const provider = detectAiProviderFromKey(apiKey, getSavedApkAiProviderPref());
  if (!provider) return null;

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
    const raw = await callAiProviderApi({
      provider,
      apiKey,
      model: lang === "si" ? provider.sinhalaModel : provider.primaryModel,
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
      providerId: provider.id,
    };
  } catch {
    return null;
  }
}

export function clearLukaAiHistory() {
  conversationHistory.length = 0;
  savePersistedHistory([]);
}
