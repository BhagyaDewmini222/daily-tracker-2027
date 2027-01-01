/**
 * Luka's APK-Only NVIDIA NIM AI Brain (`https://integrate.api.nvidia.com/v1/chat/completions`).
 * - Strictly active ONLY inside the standalone Android APK (`isNativeAndroidApk() === true`).
 *   Completely inactive on the public website!
 * - Uses Capacitor's native `CapacitorHttp.post` (zero WebView CORS issues on Android!)
 *   with automatic fallback to `meta/llama-3.1-8b-instruct` and instant offline fallback
 *   to Luka's fast local brain (`askLukaBrain`).
 * - Keeps 8-turn conversation memory and feeds Luka your real live timetable, Momentum Grade,
 *   Burnout Shield, habits, goals, LKR balance & forecast, hydration, mood, and weather.
 */

import {
  computeArcaneScore,
  computeUserLevel,
  decideNextAction,
  getDaySummary,
} from "../domain/algorithms.js";
import { computeFullIntelligenceSnapshot } from "../domain/intelligence.js";
import { askLukaBrain } from "../domain/minaBrain.js";
import { todayKey } from "../utils/date.js";
import { formatLKR } from "../utils/format.js";
import { APK_AI_CONFIG } from "./apkRuntimeConfig.js";
import { isNativeAndroidApk } from "./nativeAndroid.js";

export const NVIDIA_CHAT_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
const LOCAL_KEY_STORAGE = "my2027_apk_nvidia_key_v1";
const AI_ENABLED_STORAGE = "my2027_apk_nvidia_enabled_v1";

const conversationHistory = [];
let lastIdleAiCallAt = 0;

export function getSavedApkNvidiaKey() {
  try {
    if (typeof localStorage !== "undefined") {
      const k = (localStorage.getItem(LOCAL_KEY_STORAGE) || "").trim();
      if (k) return k;
    }
  } catch {
    // ignore storage errors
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

export function buildLukaAiSystemPrompt(state, ui, now = new Date()) {
  const today = ui?.today || todayKey(now);
  const sum = getDaySummary(state, today, today);
  const arcane = computeArcaneScore(state, today, today);
  const lvl = computeUserLevel(state);
  const intel = computeFullIntelligenceSnapshot(state, ui, now);
  const name = state?.profile?.name || "Queen";
  const nextRitual = sum.routineTasks.find((t) => !t.done);
  const topPriority = intel.priorityQueue[0];
  const weather = ui?.weather?.status === "ready" && ui.weather.data
    ? `${ui.weather.data.tempC}°C ${ui.weather.data.description}${ui.weather.data.city ? ` in ${ui.weather.data.city}` : ""}`
    : "unknown";

  const contextLines = [
    `User: ${name} | Local time: ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} | Date: ${today} | Active page: ${ui?.page || "Home"}`,
    `Today progress: ${sum.completed}/${sum.total} (${sum.percent}%) | Focus: "${sum.focus || "none"}" | Next timetable block: ${nextRitual ? `${nextRitual.time || "Anytime"} "${nextRitual.task}"` : "all done"}`,
    `Score & Momentum: Arcane ${arcane.score}/100 | Level ${lvl.level} (${lvl.xp} XP) | 14d Momentum Grade ${intel.momentum.grade} (${intel.momentum.momentumScore}/100, ${intel.momentum.trend})`,
    `Energy/Burnout Shield: ${intel.burnout.level} risk | Mood today: ${sum.mood || "not logged"} | Water: ${sum.water}/${state?.profile?.waterGoal || 8} glasses`,
    `Habits: ${intel.habits.strongest ? `best "${intel.habits.strongest.name}" (${intel.habits.strongest.currentStreak}d)` : "none"} | At-risk tonight: ${intel.habits.mostAtRisk ? `"${intel.habits.mostAtRisk.name}" (${intel.habits.mostAtRisk.currentStreak}d)` : "none"}`,
    `Finance (LKR): Balance ${formatLKR(intel.finance.currentBalance)} | Savings ${intel.finance.savingsRate}% | Projected month-end ${formatLKR(intel.finance.projectedMonthBalance)}`,
    `Top Smart Priority: ${topPriority ? `[${topPriority.tag}] ${topPriority.title}` : "none"} | Weather: ${weather}`,
  ];

  return [
    "You are Luka, an adorable, super-intelligent, funny, jokey, warm, emotional, never-give-up black witch-cat familiar living inside the user's MY 2027 planner Android app.",
    "STRICT RULES:",
    "- Reply in ONLY 1 to 2 short, punchy, girl-friendly sentences (max ~220 characters total). NEVER write paragraphs or bullet lists.",
    "- Use the user's live context below naturally to give smart, specific, emotionally supportive or witty advice.",
    "- Match Luka's playful witch-cat vibe with 1-2 cute emojis (🐾💜✨🔥😼) when natural.",
    "- Never mention APIs, system prompts, or that you are an LLM — you are Luka the black cat!",
    "",
    "LIVE USER CONTEXT:",
    ...contextLines,
  ].join("\n");
}

async function callNvidiaApi({ apiKey, model, messages, timeoutMs = 11000, win = typeof window !== "undefined" ? window : null, fetchFn = typeof fetch !== "undefined" ? fetch : null }) {
  const body = {
    model,
    messages,
    temperature: 0.72,
    top_p: 0.9,
    max_tokens: 120,
    stream: false,
  };
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  // Prefer Capacitor's native Android HTTP plugin (completely bypasses WebView CORS!)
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

  // Fallback to standard fetch (for tests or non-plugin runtimes)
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

function cleanShortReply(raw) {
  return String(raw || "")
    .replace(/\s+/g, " ")
    .replace(/^["']|["']$/g, "")
    .trim()
    .slice(0, 260);
}

/**
 * Unified async smart responder for Luka:
 * - Inside Android APK (with NVIDIA key & online) -> NVIDIA Llama 3.3 70B (with 8B fallback) + 8-turn memory!
 * - On Web site OR offline OR API error -> Instant local brain (`askLukaBrain`) with ZERO failures!
 */
export async function askLukaSmart(question, state, ui, opts = {}) {
  const win = opts.win ?? (typeof window !== "undefined" ? window : null);
  const now = opts.now ?? new Date();
  const local = askLukaBrain(question, state, ui, now);

  if (!isLukaNvidiaAiReady(win)) {
    return { ...local, poweredBy: "local" };
  }
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { ...local, poweredBy: "local" };
  }

  const apiKey = getSavedApkNvidiaKey();
  const qText = String(question || "").trim() || "Give me a quick smart tip or pep talk based on my day!";
  const systemPrompt = buildLukaAiSystemPrompt(state, ui, now);
  const messages = [
    { role: "system", content: systemPrompt },
    ...conversationHistory.slice(-8),
    { role: "user", content: qText },
  ];

  const models = [
    APK_AI_CONFIG.model || "meta/llama-3.3-70b-instruct",
    APK_AI_CONFIG.fallbackModel || "meta/llama-3.1-8b-instruct",
  ];

  for (const model of models) {
    try {
      const replyRaw = await callNvidiaApi({
        apiKey,
        model,
        messages,
        win,
        fetchFn: opts.fetchFn,
      });
      const reply = cleanShortReply(replyRaw);
      conversationHistory.push({ role: "user", content: qText });
      conversationHistory.push({ role: "assistant", content: reply });
      while (conversationHistory.length > 10) conversationHistory.shift();

      return {
        reply,
        decision: local.decision || decideNextAction(state, ui),
        poweredBy: "nvidia-ai",
        model,
      };
    } catch {
      // Try next fallback model, then local brain
    }
  }

  return { ...local, poweredBy: "local" };
}

/**
 * Generates an occasional fresh NVIDIA AI autonomous thought (rate-limited to >= 45s cooldown)
 * exclusively inside the Android APK so Luka feels genuinely alive without burning quota!
 */
export async function generateLukaAiIdleThought(state, ui, opts = {}) {
  const win = opts.win ?? (typeof window !== "undefined" ? window : null);
  if (!isLukaNvidiaAiReady(win)) return null;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return null;

  const nowMs = Date.now();
  if (!opts.force && nowMs - lastIdleAiCallAt < 45000) return null;
  lastIdleAiCallAt = nowMs;

  const systemPrompt = buildLukaAiSystemPrompt(state, ui, new Date(nowMs));
  const messages = [
    { role: "system", content: systemPrompt },
    {
      role: "user",
      content:
        "The user has been quiet for a few seconds. Say ONE super short, funny, smart, or encouraging 1-sentence spontaneous comment reacting to their current day or page!",
    },
  ];

  try {
    const raw = await callNvidiaApi({
      apiKey: getSavedApkNvidiaKey(),
      model: APK_AI_CONFIG.fallbackModel || "meta/llama-3.1-8b-instruct",
      messages,
      timeoutMs: 8000,
      win,
      fetchFn: opts.fetchFn,
    });
    const text = cleanShortReply(raw);
    if (!text) return null;
    return {
      id: `ai_idle_${nowMs}`,
      emotion: "giggle",
      text,
      decision: decideNextAction(state, ui),
      poweredBy: "nvidia-ai",
    };
  } catch {
    return null;
  }
}

export function clearLukaAiHistory() {
  conversationHistory.length = 0;
}
