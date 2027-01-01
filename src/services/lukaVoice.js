/**
 * APK-Only Voice Commands (English + Sinhala) & Cute AI Cat Voice TTS for Luka.
 * - Strictly active ONLY inside the standalone Android APK (`isNativeAndroidApk() === true`).
 * - Uses native `@capacitor-community/speech-recognition` for reliable Android mic voice commands
 *   and `@capacitor-community/text-to-speech` tuned with a cute, playful high-pitched cat voice
 *   (`pitch: 1.38`, `rate: 1.08`) + soft synthesized meow-chirp intro!
 * - Auto-detects Sinhala (`සිංහල` + Singlish) vs English and mirrors the user's language cleanly.
 */

import { isNativeAndroidApk } from "./nativeAndroid.js";

const VOICE_OUT_KEY = "my2027_apk_luka_voice_out_v1";
const VOICE_LANG_KEY = "my2027_apk_luka_voice_lang_v1";

const SINHALA_UNICODE_RE = /[\u0D80-\u0DFF]/;
const SINGLISH_WORDS_RE =
  /\b(kohomada|mata|wathura|karanna|oyata|mahansi|duka|salli|viyadam|mathak|wada|hari|naha|nae|ane|ammo|oya|mama|puluwan|baha|heta|ada|subha|lassana|podi|ekak|danna|kanna|bonna|nida|ganna|yanna|enna|kiyan|kiyanna|balanna|onna|meka|eka|mage|oyage|hoda|hondai|ayubo|ayubowan|sthuthi|bohoma)\b/i;

/**
 * Pure language detector: returns "si" for Sinhala script or Singlish, otherwise "en".
 */
export function detectUserLanguage(text) {
  const s = String(text || "").trim();
  if (!s) return "en";
  if (SINHALA_UNICODE_RE.test(s)) return "si";
  const matches = s.match(new RegExp(SINGLISH_WORDS_RE.source, "gi"));
  if (matches && matches.length >= 2) return "si";
  if (matches && matches.length === 1 && s.split(/\s+/).length <= 4) return "si";
  return "en";
}

/**
 * Strips emojis and decorative symbols so Android TTS speaks cleanly without reading symbol names.
 */
export function sanitizeForCatSpeech(text) {
  return String(text || "")
    .replace(/[*_`~#✦🐾💜✨🔥😼😾😈💧⚡🌙☀️🎯💸🐟🎤🔔👑💖💤↻→]/g, " ")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isLukaVoiceOutputEnabled() {
  try {
    if (typeof localStorage !== "undefined") {
      return localStorage.getItem(VOICE_OUT_KEY) !== "0";
    }
  } catch {
    // ignore
  }
  return true;
}

export function setLukaVoiceOutputEnabled(enabled) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(VOICE_OUT_KEY, enabled ? "1" : "0");
    }
  } catch {
    // ignore
  }
}

export function getVoiceInputLang() {
  try {
    if (typeof localStorage !== "undefined") {
      const v = localStorage.getItem(VOICE_LANG_KEY);
      if (v === "si-LK" || v === "en-US") return v;
    }
  } catch {
    // ignore
  }
  return "en-US";
}

export function setVoiceInputLang(lang) {
  const clean = lang === "si-LK" ? "si-LK" : "en-US";
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(VOICE_LANG_KEY, clean);
    }
  } catch {
    // ignore
  }
  return clean;
}

/**
 * Soft, adorable synthesized Web Audio kitten meow-chirp played right before Luka speaks!
 */
export function playCuteCatChirp() {
  if (typeof window === "undefined") return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(1020, now + 0.065);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.14);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
    setTimeout(() => ctx.close().catch(() => {}), 260);
  } catch {
    // Ignore autoplay errors
  }
}

export async function getMicPermissionStatus(win = typeof window !== "undefined" ? window : null) {
  if (!isNativeAndroidApk(win)) return "unsupported";
  const SR = win?.Capacitor?.Plugins?.SpeechRecognition;
  if (!SR) return "unsupported";
  try {
    const res = await SR.checkPermissions();
    return res?.speechRecognition || "prompt";
  } catch {
    return "unsupported";
  }
}

export async function requestMicPermission(win = typeof window !== "undefined" ? window : null) {
  if (!isNativeAndroidApk(win)) return "unsupported";
  const SR = win?.Capacitor?.Plugins?.SpeechRecognition;
  if (!SR) return "unsupported";
  try {
    const res = await SR.requestPermissions();
    return res?.speechRecognition || "denied";
  } catch {
    return "denied";
  }
}

/**
 * Speaks Luka's reply using a cute, lively, higher-pitched cat voice (APK-only!).
 * Automatically speaks Sinhala (`si-LK`) when text contains Sinhala script and English (`en-US`) otherwise.
 */
export async function speakLukaCatVoice(text, opts = {}) {
  const win = opts.win ?? (typeof window !== "undefined" ? window : null);
  if (!isNativeAndroidApk(win)) return false;
  if (!opts.force && !isLukaVoiceOutputEnabled()) return false;

  const clean = sanitizeForCatSpeech(text);
  if (!clean) return false;

  const isSinhala = SINHALA_UNICODE_RE.test(clean) || opts.lang === "si" || opts.lang === "si-LK";
  const ttsLang = isSinhala ? "si-LK" : "en-US";
  if (opts.chirp !== false) playCuteCatChirp();

  const TTS = win?.Capacitor?.Plugins?.TextToSpeech;
  if (TTS && typeof TTS.speak === "function") {
    try {
      await TTS.stop?.().catch?.(() => {});
      await TTS.speak({
        text: clean,
        lang: ttsLang,
        rate: isSinhala ? 1.02 : 1.08,
        pitch: 1.38, // adorable playful cute cat pitch!
        volume: 1.0,
        category: "ambient",
      });
      return true;
    } catch {
      // If phone lacks si-LK voice pack, retry cleanly with default English voice
      if (ttsLang === "si-LK") {
        try {
          await TTS.speak({ text: clean, lang: "en-US", rate: 1.05, pitch: 1.35, volume: 1.0 });
          return true;
        } catch {
          return false;
        }
      }
      return false;
    }
  }

  // Fallback to Web SpeechSynthesis if running inside an APK WebView without plugin
  if (win?.speechSynthesis && typeof SpeechSynthesisUtterance !== "undefined") {
    try {
      win.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = ttsLang;
      u.pitch = 1.38;
      u.rate = 1.06;
      win.speechSynthesis.speak(u);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function stopLukaCatVoice(win = typeof window !== "undefined" ? window : null) {
  try {
    await win?.Capacitor?.Plugins?.TextToSpeech?.stop?.();
  } catch {
    // ignore
  }
  try {
    win?.speechSynthesis?.cancel?.();
  } catch {
    // ignore
  }
}

/**
 * Listens for a direct voice command inside the Android APK (English or Sinhala!).
 */
export async function listenLukaVoiceCommand({ lang, win = typeof window !== "undefined" ? window : null } = {}) {
  if (!isNativeAndroidApk(win)) {
    return { ok: false, error: "Voice commands are available in the Android APK." };
  }

  const language = lang || getVoiceInputLang();
  const SR = win?.Capacitor?.Plugins?.SpeechRecognition;

  if (SR && typeof SR.start === "function") {
    try {
      const avail = await SR.available?.();
      if (avail && avail.available === false) {
        return { ok: false, error: "Speech recognition service not available on this phone." };
      }
      let perm = await SR.checkPermissions();
      if (perm?.speechRecognition !== "granted") {
        perm = await SR.requestPermissions();
      }
      if (perm?.speechRecognition !== "granted") {
        return { ok: false, error: "Microphone permission is needed for Luka voice commands." };
      }

      await stopLukaCatVoice(win);
      const result = await SR.start({
        language,
        maxResults: 3,
        prompt: language === "si-LK" ? "ලූකාට කියන්න… 🐾" : "Talk to Luka… 🐾",
        partialResults: false,
        popup: true,
      });
      const transcript = String(result?.matches?.[0] || "").trim();
      if (!transcript) {
        return { ok: false, error: "Luka didn't catch that — try speaking again!" };
      }
      return { ok: true, transcript, language };
    } catch (err) {
      return { ok: false, error: err?.message || "Voice listening cancelled." };
    }
  }

  // Fallback to Web Speech API inside WebView if plugin missing
  const WebSR = win?.SpeechRecognition || win?.webkitSpeechRecognition;
  if (!WebSR) {
    return { ok: false, error: "Voice recognition is unavailable on this device." };
  }

  return new Promise((resolve) => {
    try {
      const rec = new WebSR();
      rec.lang = language;
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (e) => {
        const transcript = String(e.results?.[0]?.[0]?.transcript || "").trim();
        resolve(transcript ? { ok: true, transcript, language } : { ok: false, error: "Didn't catch that." });
      };
      rec.onerror = () => resolve({ ok: false, error: "Could not hear voice clearly." });
      rec.start();
    } catch {
      resolve({ ok: false, error: "Could not start microphone." });
    }
  });
}
