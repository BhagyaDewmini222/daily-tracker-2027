/**
 * APK-Only Background Voice Commands (100% Auto English / Singlish / Sinhala)
 * & Slower Cute Chipmunk AI Voice TTS for Luka.
 * - Strictly active ONLY inside the standalone Android APK (`isNativeAndroidApk() === true`).
 * - Background listening (`popup: false`) -> ZERO Google popup dialog!
 * - Chipmunk voice (`pitch: 1.82`) at a slower, crystal-clear speaking speed (`rate: 0.80–0.84`)
 *   + bright chipmunk-kitten double-chirp intro!
 * - Automatically detects English, Broken English, Singlish (all styles), and Sinhala (`සිංහල`).
 */

import { isNativeAndroidApk } from "./nativeAndroid.js";

export const LUKA_CHIPMUNK_PITCH = 1.82;
export const LUKA_ENGLISH_RATE = 0.84;
export const LUKA_SINHALA_RATE = 0.80;

const VOICE_OUT_KEY = "my2027_apk_luka_voice_out_v1";
const VOICE_LANG_KEY = "my2027_apk_luka_voice_lang_v1";
const AUTO_LAST_LANG_KEY = "my2027_apk_luka_last_lang_v1";

const SINHALA_UNICODE_RE = /[\u0D80-\u0DFF]/;

// Covers standard Singlish, w/v & t/th spelling variants, and SMS/chat vowel-dropped Sri Lankan Singlish!
const SINGLISH_STRONG_RE =
  /\b(kohomada|khmada|kohomd|khmd|mokada|mokakda|mokkd|mkd|wathura|watura|wathur|karanna|krnna|karamu|krmu|karanawa|krnw|karanne|krnne|oyata|oyt|oyage|oyg|mahansi|mahansii|nidimatha|nidimathai|nidaganna|kammali|kammeli|badagini|badaginii|salli|viyadam|wiyadam|viyadama|wiyadama|adayam|mathak|matak|puluwan|plwn|pulwn|thiyenawa|thiyenwa|tiyenawa|tynw|naha|nahe|nehe|nane|ayubo|ayubowan|sthuthi|bohoma|lassana|lassanai|hondai|hodai|hodatama|amarui|amaru|machan|mchn|machn|mcn|ayyo|aiyo|aiyoo|ayiyoo|elakiri|supiri|patta|sirawata|pissuda|pissu|dukai|sathutui|satutui|tharaha|taraha|bayai|ikmanata|ikmnt|hamadama|kalagunaya|ingrisi|kiyanna|kynna|balanna|blnna|denna|dnna|danna|ganna|gnna|yanna|ynna|enna|enwa|innawa|inwa|karala|krla|ekathu|witharai|witarai|thamai|tamai|newei|nemei|mokuth|mukuth|hariyata|hondata|lassanata)\b/i;

const SINGLISH_SOFT_RE =
  /\b(mata|mt|mta|duka|wada|weda|hari|hri|nae|ane|anee|aneee|ammo|ammoo|oya|mama|baha|heta|ada|adath|hetath|iye|iyeth|subha|podi|ekak|ekk|kanna|bonna|nida|kiyan|onna|meka|eka|mage|hoda|bn|bng|ela|maru|shok|shoi|nikan|paw|ehema|ehma|mehema|mhma|ithin|itin|nisa|wage|wge|tikak|tkk|godak|gdk|thawa|tawa|passe|psse|aluth|alut|parana|wela|welaa|giya|awa|kamak|kmk|epaa|epa|oni|oone|ona|sira|aththa|atta|boru|welawa|welawe|dawasa|dawas|hitha|hithata|langa|ekka|oww|kisi)\b/i;

const BROKEN_ENGLISH_HINT_RE =
  /\b(i\s+(?:am\s+)?very\s+tired|no\s+mood|my\s+head\s+(?:is\s+)?pain|yesterday\s+i\s+go|i\s+am\s+agree|return\s+back|discuss\s+about|more\s+better|(?:he|she|it)\s+don'?t|i\s+didn'?t\s+(?:went|ate|saw|did|came)|i\s+(?:tired|sad|happy|busy|hungry|stressed|bored)|do\s+a?\s*mistake|how\s+to\s+say|english\s+walin)\b/i;

/**
 * Rich multi-style language profiler:
 * Recognizes Sinhala Unicode, standard Singlish, phonetic/SMS Singlish (`khmd`, `mkd`, `watura`, `wiyadam`, `mt`, `bn`),
 * broken English, and standard English without false positives on ordinary English words.
 */
export function detectLanguageProfile(text) {
  const s = String(text || "").trim();
  if (!s) return { lang: "en", style: "english", isSinglish: false, isBrokenEnglish: false };

  if (SINHALA_UNICODE_RE.test(s)) {
    return { lang: "si", style: "sinhala", isSinglish: false, isBrokenEnglish: false };
  }

  const strongMatches = s.match(new RegExp(SINGLISH_STRONG_RE.source, "gi")) || [];
  const softMatches = s.match(new RegExp(SINGLISH_SOFT_RE.source, "gi")) || [];
  const wordCount = s.split(/\s+/).filter(Boolean).length;
  const broken = BROKEN_ENGLISH_HINT_RE.test(s);

  // Even 1 strong Singlish/SMS token (e.g. "khmd luka", "watura", "wiyadam 500") or 2+ mixed tokens -> Singlish ("si")!
  const singlishScore = strongMatches.length * 2 + softMatches.length;
  if (singlishScore >= 2 || (softMatches.length === 1 && wordCount <= 3)) {
    return { lang: "si", style: "singlish", isSinglish: true, isBrokenEnglish: broken };
  }

  return {
    lang: "en",
    style: broken ? "broken_english" : "english",
    isSinglish: false,
    isBrokenEnglish: broken,
  };
}

/**
 * Pure language detector: returns "si" for Sinhala script or any Singlish dialect/SMS style, otherwise "en".
 */
export function detectUserLanguage(text) {
  return detectLanguageProfile(text).lang;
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
 * Automatically selects the smartest background recognition locale with ZERO manual switcher:
 * - If the user was just speaking/typing Sinhala script, listens in `si-LK`.
 * - Otherwise uses `en-US` (which understands English, Broken English, and phonetic Singlish!).
 */
export function getAutoVoiceLocale() {
  try {
    if (typeof localStorage !== "undefined") {
      if (localStorage.getItem(AUTO_LAST_LANG_KEY) === "si") return "si-LK";
    }
    if (typeof navigator !== "undefined" && /^si\b/i.test(navigator.language || "")) {
      return "si-LK";
    }
  } catch {
    // ignore
  }
  return "en-US";
}

/**
 * Bright, adorable synthesized Web Audio chipmunk-kitten double-chirp played before Luka speaks!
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
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1620, now + 0.055);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(1520, now + 0.16);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
    setTimeout(() => ctx.close().catch(() => {}), 280);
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
 * Speaks Luka's reply using a cute, playful CHIPMUNK voice at a slower, super-clear speed (APK-only!).
 * Automatically speaks Sinhala (`si-LK`) when text contains Sinhala script and English (`en-US`) otherwise.
 * Fires `onStart` / `onEnd` callbacks so Luka's animated mouth & paws move in exact sync with speech!
 */
export async function speakLukaCatVoice(text, opts = {}) {
  const win = opts.win ?? (typeof window !== "undefined" ? window : null);
  if (!isNativeAndroidApk(win)) return false;
  if (!opts.force && !isLukaVoiceOutputEnabled()) return false;

  const clean = sanitizeForCatSpeech(text);
  if (!clean) return false;

  const isSinhala = SINHALA_UNICODE_RE.test(clean) || opts.lang === "si" || opts.lang === "si-LK";
  const ttsLang = isSinhala ? "si-LK" : "en-US";
  const rate = isSinhala ? LUKA_SINHALA_RATE : LUKA_ENGLISH_RATE;
  const pitch = LUKA_CHIPMUNK_PITCH;
  if (opts.chirp !== false) playCuteCatChirp();

  const notifyStart = () => {
    try {
      opts.onStart?.();
    } catch {
      // ignore
    }
  };
  const notifyEnd = () => {
    try {
      opts.onEnd?.();
    } catch {
      // ignore
    }
  };

  const TTS = win?.Capacitor?.Plugins?.TextToSpeech;
  if (TTS && typeof TTS.speak === "function") {
    notifyStart();
    try {
      await TTS.stop?.().catch?.(() => {});
      await TTS.speak({
        text: clean,
        lang: ttsLang,
        rate,
        pitch,
        volume: 1.0,
        category: "ambient",
      });
      notifyEnd();
      return true;
    } catch {
      // If phone lacks si-LK voice pack, retry cleanly with default English chipmunk voice
      if (ttsLang === "si-LK") {
        try {
          await TTS.speak({ text: clean, lang: "en-US", rate: LUKA_ENGLISH_RATE, pitch, volume: 1.0 });
          notifyEnd();
          return true;
        } catch {
          notifyEnd();
          return false;
        }
      }
      notifyEnd();
      return false;
    }
  }

  // Fallback to Web SpeechSynthesis if running inside an APK WebView without plugin
  if (win?.speechSynthesis && typeof SpeechSynthesisUtterance !== "undefined") {
    try {
      win.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(clean);
      u.lang = ttsLang;
      u.pitch = pitch;
      u.rate = rate;
      u.onstart = notifyStart;
      u.onend = notifyEnd;
      u.onerror = notifyEnd;
      win.speechSynthesis.speak(u);
      return true;
    } catch {
      notifyEnd();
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

export async function stopLukaVoiceListening(win = typeof window !== "undefined" ? window : null) {
  try {
    await win?.Capacitor?.Plugins?.SpeechRecognition?.stop?.();
  } catch {
    // ignore
  }
}

/**
 * Listens SILENTLY IN THE BACKGROUND inside the Android APK (`popup: false`) —
 * ZERO ugly Google listening popup window! Luka's own animated ears & soundwaves react live.
 */
export async function listenLukaVoiceCommand({
  lang,
  onSpeechStart,
  onSpeechEnd,
  win = typeof window !== "undefined" ? window : null,
} = {}) {
  if (!isNativeAndroidApk(win)) {
    return { ok: false, error: "Voice commands are available in the Android APK." };
  }

  const language = lang || getAutoVoiceLocale();
  const SR = win?.Capacitor?.Plugins?.SpeechRecognition;

  if (SR && typeof SR.start === "function") {
    let stateHandle = null;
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

      if (typeof SR.addListener === "function") {
        try {
          stateHandle = await SR.addListener("listeningState", (ev) => {
            if (ev?.status === "started") onSpeechStart?.();
            else if (ev?.status === "stopped") onSpeechEnd?.();
          });
        } catch {
          // ignore if mock plugin omits addListener
        }
      }

      // popup: false -> runs invisibly in background with ZERO Google popup modal!
      const result = await SR.start({
        language,
        maxResults: 5,
        partialResults: false,
        popup: false,
      });
      const matches = Array.isArray(result?.matches) ? result.matches : [];
      const transcript = String(matches[0] || "").trim();
      if (!transcript) {
        return { ok: false, error: "Luka didn't catch that — tap 🎤 and speak again!" };
      }
      return { ok: true, transcript, matches, language };
    } catch (err) {
      return { ok: false, error: err?.message || "Voice listening stopped." };
    } finally {
      try {
        await stateHandle?.remove?.();
      } catch {
        // ignore
      }
      onSpeechEnd?.();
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
      rec.maxAlternatives = 3;
      rec.onstart = () => onSpeechStart?.();
      rec.onend = () => onSpeechEnd?.();
      rec.onresult = (e) => {
        const transcript = String(e.results?.[0]?.[0]?.transcript || "").trim();
        resolve(transcript ? { ok: true, transcript, language } : { ok: false, error: "Didn't catch that." });
      };
      rec.onerror = () => resolve({ ok: false, error: "Could not hear voice clearly." });
      rec.start();
    } catch {
      onSpeechEnd?.();
      resolve({ ok: false, error: "Could not start microphone." });
    }
  });
}
