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

// Alvin-style cheeky BOY chipmunk voice (male Android TTS voice pitch-shifted to 1.74x at clear relaxed speed!)
export const LUKA_CHIPMUNK_PITCH = 1.74;
export const LUKA_ENGLISH_RATE = 0.88;
export const LUKA_SINHALA_RATE = 0.84;

const VOICE_OUT_KEY = "my2027_apk_luka_voice_out_v2";
const VOICE_LANG_KEY = "my2027_apk_luka_voice_lang_v1";
const AUTO_LAST_LANG_KEY = "my2027_apk_luka_last_lang_v1";

const SINHALA_UNICODE_RE = /[\u0D80-\u0DFF]/;

// Detects English sentences phonetically transcribed into Sinhala letters by Android's si-LK recognizer
// (e.g. "ටෙල් මී අ ජෝක්", "වට් ෂුඩ් අයි ඩූ ටුඩේ", "හෙලෝ ලූකා හව් ආ යූ", "ඕපන් මනී", "ඇඩ් වෝටර්")
const ENGLISH_IN_SINHALA_WORDS_RE =
  /(හෙලෝ|හායි|බායි|හව්|ආ යූ|වට්|වට්ස්|වෙයා|වෙන්|වයි|හූ|කැන්|කුඩ්|විල්|ෂුඩ්|වුඩ්|ඩූ|ඩිඩ්|ඩස්|ඉස්|ආර්|වෝස්|වර්|හෑව්|හෑස්|අයි|යූ|මී|මයි|යුවර්|වී|දේ|හී|ෂී|ඉට්|දිස්|දැට්|ටු|ෆෝ|විත්|අබවුට්|ෆ්‍රොම්|ඉන්|ඔන්|ඇට්|ඇන්ඩ්|බට්|නොට්|නෝ|යෙස්|ඕකේ|ප්ලීස්|තැන්ක්|සොරි|ගුඩ්|බෑඩ්|මෝනින්|නයිට්|ටුඩේ|ටුමෝරෝ|යෙස්ටර්ඩේ|නව්|ලේටර්|ටයිම්|ඩේ|ටෙල්|සේ|ටෝක්|ස්පීක්|හෙල්ප්|ෂෝ|ගිව්|ටේක්|මේක්|චෙක්|ෆීල්|ෆීලින්|තින්ක්|වෝන්ට්|නීඩ්|ලයික්|ලව්|ජෝක්|ස්ටඩි|වර්ක්|බිසී|ටයර්ඩ්|හැපි|සෑඩ්|ස්ට්‍රෙස්ඩ්|හන්ග්‍රි|බෝර්ඩ්|ඕපන්|ඇඩ්|සෙට්|ගෝ|වෝටර්|ටාස්ක්|මනී|බජට්|රිමයින්ඩර්|හැබිට්|ගෝල්|ජර්නල්|මූඩ්|ප්‍රොෆයිල්|කැලැන්ඩර්|ප්‍රොග්‍රස්|ස්පෙන්ට්|කම්ප්ලීට්|ෆිනිෂ්|අන්ඩූ|වෙදර්|ස්ලීප්|වේක්|ෆෝකස්|ප්‍රැක්ටිස්|ඉන්ග්ලිෂ්|රෝල්ප්ලේ|ෂැඩෝ|ලෙට්ස්|ලූකා)/g;

const REAL_SINHALA_GRAMMAR_RE =
  /(මට|මම|ඔයා|කොහොමද|මොකද|මොනවද|කවදද|කොහෙද|ඇයි|වතුර|වැඩක්|වැඩේ|වැඩ|දාන්න|කරන්න|කරමු|කළා|කරනවා|බිව්වා|බොන්න|කන්න|වියදම්|වියදම|රුපියල්|සල්ලි|මුදල්|මතක්|විනාඩි|මහන්සි|දුක|සතුට|නිදිමත|නිදාගන්න|ඇහැරෙන්න|කාලගුණ|අරින්න|පෙන්නන්න|යන්න|එන්න|බලන්න|කියන්න|දෙන්න|ගන්න|පුරුදු|ඉලක්ක|ඩයරි|ආදායම|ගෙව්වා|ලැබුණා|ආපසු|අද|හෙට|ඊයේ|නැහැ|නෑ|හරි|ඔව්|එපා|පුළුවන්|බැහැ|ගොඩක්|ටිකක්|පොඩි|ලොකු|අනේ|අම්මෝ|ස්තූතියි|ආයුබෝවන්|සුභ|ලස්සන|හොඳ|කම්මැලි|බඩගිනි|විහිළු|විහිළුවක්|පාඩම්|කෑම|දවස|වෙලාව|ඉතිරි|අලුත්|පරණ|එකක්|එක|මේක|ඒක|මගේ|ඔයාගේ|වගේ|නිසා|ඉතින්|තව|පස්සේ|දැන්)/;

// Covers standard Singlish, w/v & t/th spelling variants, and SMS/chat vowel-dropped Sri Lankan Singlish!
const SINGLISH_STRONG_RE =
  /\b(kohomada|khmada|kohomd|khmd|mokada|mokakda|mokkd|mkd|wathura|watura|wathur|karanna|krnna|karamu|krmu|karanawa|krnw|karanne|krnne|oyata|oyt|oyage|oyg|mahansi|mahansii|nidimatha|nidimathai|nidaganna|kammali|kammeli|badagini|badaginii|salli|viyadam|wiyadam|viyadama|wiyadama|adayam|mathak|matak|puluwan|plwn|pulwn|thiyenawa|thiyenwa|tiyenawa|tynw|naha|nahe|nehe|nane|ayubo|ayubowan|sthuthi|bohoma|lassana|lassanai|hondai|hodai|hodatama|amarui|amaru|machan|mchn|machn|mcn|ayyo|aiyo|aiyoo|ayiyoo|elakiri|supiri|patta|sirawata|pissuda|pissu|dukai|sathutui|satutui|tharaha|taraha|bayai|ikmanata|ikmnt|hamadama|kalagunaya|ingrisi|kiyanna|kynna|balanna|blnna|denna|dnna|danna|ganna|gnna|yanna|ynna|enna|enwa|innawa|inwa|karala|krla|ekathu|witharai|witarai|thamai|tamai|newei|nemei|mokuth|mukuth|hariyata|hondata|lassanata)\b/i;

const SINGLISH_SOFT_RE =
  /\b(mata|mt|mta|duka|wada|weda|hari|hri|nae|ane|anee|aneee|ammo|ammoo|oya|mama|baha|heta|ada|adath|hetath|iye|iyeth|subha|podi|ekak|ekk|kanna|bonna|nida|kiyan|onna|meka|eka|mage|hoda|bn|bng|ela|maru|shok|shoi|nikan|paw|ehema|ehma|mehema|mhma|ithin|itin|nisa|wage|wge|tikak|tkk|godak|gdk|thawa|tawa|passe|psse|aluth|alut|parana|wela|welaa|giya|awa|kamak|kmk|epaa|epa|oni|oone|ona|sira|aththa|atta|boru|welawa|welawe|dawasa|dawas|hitha|hithata|langa|ekka|oww|kisi)\b/i;

const BROKEN_ENGLISH_HINT_RE =
  /\b(i\s+(?:am\s+)?very\s+tired|no\s+mood|my\s+head\s+(?:is\s+)?pain|yesterday\s+i\s+go|i\s+am\s+agree|return\s+back|discuss\s+about|more\s+better|(?:he|she|it)\s+don'?t|i\s+didn'?t\s+(?:went|ate|saw|did|came)|i\s+(?:tired|sad|happy|busy|hungry|stressed|bored)|do\s+a?\s*mistake|how\s+to\s+say|english\s+walin)\b/i;

/**
 * Rich multi-style language profiler:
 * Recognizes Sinhala Unicode, English phonetically transcribed into Sinhala script by si-LK mic,
 * standard Singlish, phonetic/SMS Singlish (`khmd`, `mkd`, `watura`, `wiyadam`, `mt`, `bn`),
 * broken English, and standard English without false positives on ordinary English words.
 */
export function detectLanguageProfile(text) {
  const s = String(text || "").trim();
  if (!s) return { lang: "en", style: "english", isSinglish: false, isBrokenEnglish: false, hasSinhalaScript: false };

  if (SINHALA_UNICODE_RE.test(s)) {
    const hasRealSinhala = REAL_SINHALA_GRAMMAR_RE.test(s);
    const enInSiHits = (s.match(ENGLISH_IN_SINHALA_WORDS_RE) || []).length;
    const words = s.split(/\s+/).filter(Boolean).length;
    // If Android's si-LK mic transcribed pure English into Sinhala letters (zero Sinhala grammar words, >=2 English phonetic hits or all words English phonetic)
    if (!hasRealSinhala && enInSiHits >= 1 && (enInSiHits >= 2 || words <= 2)) {
      return {
        lang: "en",
        style: "english_in_sinhala_script",
        isSinglish: false,
        isBrokenEnglish: false,
        hasSinhalaScript: true,
      };
    }
    return {
      lang: "si",
      style: "sinhala",
      isSinglish: false,
      isBrokenEnglish: false,
      hasSinhalaScript: true,
    };
  }

  const strongMatches = s.match(new RegExp(SINGLISH_STRONG_RE.source, "gi")) || [];
  const softMatches = s.match(new RegExp(SINGLISH_SOFT_RE.source, "gi")) || [];
  const wordCount = s.split(/\s+/).filter(Boolean).length;
  const broken = BROKEN_ENGLISH_HINT_RE.test(s);

  // Even 1 strong Singlish/SMS token (e.g. "khmd luka", "watura", "wiyadam 500") or 2+ mixed tokens -> Singlish ("si")!
  const singlishScore = strongMatches.length * 2 + softMatches.length;
  if (singlishScore >= 2 || (softMatches.length === 1 && wordCount <= 3)) {
    return { lang: "si", style: "singlish", isSinglish: true, isBrokenEnglish: broken, hasSinhalaScript: false };
  }

  return {
    lang: "en",
    style: broken ? "broken_english" : "english",
    isSinglish: false,
    isBrokenEnglish: broken,
    hasSinhalaScript: false,
  };
}

const APP_DOMAIN_VOICE_RE =
  /\b(luka|timetable|routine|schedule|task|todo|habit|streak|goal|money|expense|income|spent|lkr|rupee|reminder|remind|water|glass|mood|journal|calendar|insight|progress|weather|sleep|wake|undo|open|add|delete|remove|edit|change)\b|වතුර|වැඩ|වියදම්|ආදායම්|සල්ලි|මතක්|ඉලක්ක|පුරුදු|කාලසටහන්|ලූකා/i;

/**
 * Normalizes common Android ASR phonetic mishearings of Luka's name and app command homophones
 * so voice detection accurately recognizes Luka & commands in both English and Sinhala!
 */
export function normalizeVoiceTranscript(raw, lang = "en-US") {
  let s = String(raw || "").trim().replace(/\s+/g, " ");
  if (!s) return "";

  // Fix frequent ASR misspellings of "Luka" / "ලූකා"
  s = s
    .replace(/\b(luca|lucca|louca|looka|looker|loka|ruka|lukka)\b/gi, "Luka")
    .replace(/(ලුකා|ලෝකා|ලුක|ලූක)(?=\s|$|[.,!?])/g, "ලූකා");

  // Fix common split command words & currency homophones
  if (!SINHALA_UNICODE_RE.test(s) || lang === "en-US") {
    s = s
      .replace(/\btime\s+table\b/gi, "timetable")
      .replace(/\bto\s+do\b/gi, "task")
      .replace(/\bcheck\s+list\b/gi, "checklist")
      .replace(/\b(?:rupees|rs\.?|l\.k\.r\.?)\b/gi, "LKR")
      .replace(/\badd\s+a\s+glass\s+of\s+water\b/gi, "add water");
  }

  return s.replace(/\s+/g, " ").trim();
}

/**
 * Evaluates all Android speech hypotheses (`matches[0..7]`) + acoustic `confidences`
 * and picks the clearest, most accurate Luka command or conversational sentence!
 */
export function pickBestTranscriptCandidate(matches = [], commandMatcher = null, confidences = [], lang = "en-US") {
  const list = (Array.isArray(matches) ? matches : [])
    .map((m) => normalizeVoiceTranscript(m, lang))
    .filter(Boolean);
  if (!list.length) return "";
  if (list.length === 1) return list[0];

  const confList = Array.isArray(confidences) ? confidences : [];
  let best = list[0];
  let bestScore = -Infinity;
  for (let i = 0; i < list.length; i++) {
    const text = list[i];
    let score = Math.max(0, 8 - i * 1.1); // natural preference for top acoustic rank
    const conf = Number(confList[i]);
    if (Number.isFinite(conf) && conf >= 0 && conf <= 1) {
      score += conf * 14;
    }
    if (commandMatcher && commandMatcher(text)) score += 18;
    if (APP_DOMAIN_VOICE_RE.test(text)) score += 5;
    if (REAL_SINHALA_GRAMMAR_RE.test(text)) score += 5;
    if (/\d+/.test(text)) score += 2;
    if (text.length >= 4) score += 1.5;
    if (text.split(/\s+/).length >= 2) score += 1.5;
    if (score > bestScore) {
      bestScore = score;
      best = text;
    }
  }
  return best;
}

/**
 * Pure language detector: returns "si" for Sinhala script or any Singlish dialect/SMS style, otherwise "en".
 */
export function detectUserLanguage(text) {
  return detectLanguageProfile(text).lang;
}

/**
 * Strips emojis, markdown symbols, variation selectors, and any stray UTF-16 surrogates
 * so Android JNI & TextToSpeech receive 100% valid, clean spoken text (NEVER leaving lone surrogates!).
 */
export function sanitizeForCatSpeech(text) {
  return String(text || "")
    .replace(/\p{Extended_Pictographic}/gu, " ")
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\uFE0E\uFE0F\u200D]/gu, " ")
    .replace(/[\uD800-\uDFFF]/g, " ")
    .replace(/[*_`~#✦↻→•]+/g, " ")
    .replace(/[—–]+/g, ", ")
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
 * Returns the user's selected VOICE-ONLY recognition language (`en-US` or `si-LK`).
 * Text chat ALWAYS remains 100% auto-detected across English, Broken English, Singlish, and Sinhala!
 */
export function getAutoVoiceLocale() {
  return getVoiceInputLang();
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
  const LukaSR = win?.Capacitor?.Plugins?.LukaSpeech;
  if (LukaSR && typeof LukaSR.checkPermissions === "function") {
    try {
      const res = await LukaSR.checkPermissions();
      return res?.microphone || "prompt";
    } catch {
      // fall through
    }
  }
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
  const LukaSR = win?.Capacitor?.Plugins?.LukaSpeech;
  if (LukaSR && typeof LukaSR.requestPermissions === "function") {
    try {
      const res = await LukaSR.requestPermissions();
      return res?.microphone || "denied";
    } catch {
      // fall through
    }
  }
  const SR = win?.Capacitor?.Plugins?.SpeechRecognition;
  if (!SR) return "unsupported";
  try {
    const res = await SR.requestPermissions();
    return res?.speechRecognition || "denied";
  } catch {
    return "denied";
  }
}

let lastVoiceDiagnostic = { engine: "none", voice: "", error: "" };

export function getLastVoiceDiagnostic() {
  return { ...lastVoiceDiagnostic };
}

/**
 * Speaks Luka's reply using an Alvin-style boy chipmunk voice at a slower, super-clear speed (APK-only!).
 * Automatically speaks Sinhala (`si-LK`) when text contains Sinhala script and English (`en-US`) otherwise.
 * Fires `onStart` / `onEnd` callbacks so Luka's animated mouth & paws move in exact sync with speech!
 */
export async function speakLukaCatVoice(text, opts = {}) {
  const win = opts.win ?? (typeof window !== "undefined" ? window : null);
  if (!isNativeAndroidApk(win)) {
    lastVoiceDiagnostic = { engine: "none", voice: "", error: "Not in Android APK" };
    return false;
  }
  if (!opts.force && !isLukaVoiceOutputEnabled()) {
    lastVoiceDiagnostic = { engine: "muted", voice: "", error: "Voice output muted" };
    return false;
  }

  const clean = sanitizeForCatSpeech(text);
  if (!clean) {
    lastVoiceDiagnostic = { engine: "none", voice: "", error: "Empty sanitized text" };
    return false;
  }

  // Always match the ACTUAL script of Luka's spoken text so English replies NEVER get read in si-LK!
  const isSinhala = SINHALA_UNICODE_RE.test(clean);
  const ttsLang = isSinhala ? "si-LK" : "en-US";
  const rate = isSinhala ? LUKA_SINHALA_RATE : LUKA_ENGLISH_RATE;
  const pitch = LUKA_CHIPMUNK_PITCH;
  const errs = [];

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

  // 1. Primary (Android APK): Direct Native Alvin Boy-Chipmunk Speaker TTS (`LukaSpeech.speakChipmunk`)
  const LukaNative = win?.Capacitor?.Plugins?.LukaSpeech;
  if (LukaNative && typeof LukaNative.speakChipmunk === "function") {
    notifyStart();
    try {
      const res = await LukaNative.speakChipmunk({
        text: clean,
        lang: ttsLang,
        rate,
        pitch,
      });
      lastVoiceDiagnostic = {
        engine: "native-alvin",
        voice: res?.voice || "default",
        error: "",
      };
      notifyEnd();
      return true;
    } catch (err) {
      errs.push(`NativeTTS: ${err?.message || "err"}`);
      notifyEnd();
    }
  } else if (win?.Capacitor && typeof win.Capacitor.nativePromise === "function") {
    // Secondary direct native bridge call in case Plugins proxy wasn't hydrated yet
    notifyStart();
    try {
      const res = await win.Capacitor.nativePromise("LukaSpeech", "speakChipmunk", {
        text: clean,
        lang: ttsLang,
        rate,
        pitch,
      });
      lastVoiceDiagnostic = {
        engine: "native-alvin-bridge",
        voice: res?.voice || "default",
        error: "",
      };
      notifyEnd();
      return true;
    } catch (err) {
      errs.push(`NativeBridgeTTS: ${err?.message || "err"}`);
      notifyEnd();
    }
  }

  if (opts.chirp !== false) playCuteCatChirp();

  // 2. Fallback: `@capacitor-community/text-to-speech` (WITHOUT quiet "ambient" category!)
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
      });
      lastVoiceDiagnostic = { engine: "community-tts", voice: ttsLang, error: "" };
      notifyEnd();
      return true;
    } catch (err1) {
      errs.push(`CommTTS(${ttsLang}): ${err1?.message || "err"}`);
      try {
        await TTS.speak({ text: clean, lang: "en-US", rate: LUKA_ENGLISH_RATE, pitch: 1.55, volume: 1.0 });
        lastVoiceDiagnostic = { engine: "community-tts-en", voice: "en-US", error: "" };
        notifyEnd();
        return true;
      } catch (err2) {
        errs.push(`CommTTS(en): ${err2?.message || "err"}`);
        notifyEnd();
      }
    }
  }

  // 3. Final Fallback: Web SpeechSynthesis inside WebView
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
      lastVoiceDiagnostic = { engine: "webview-speech", voice: ttsLang, error: errs.join(" | ") };
      return true;
    } catch (err) {
      errs.push(`WebSpeech: ${err?.message || "err"}`);
      notifyEnd();
      lastVoiceDiagnostic = { engine: "failed", voice: "", error: errs.join(" | ") };
      return false;
    }
  }
  lastVoiceDiagnostic = { engine: "failed", voice: "", error: errs.join(" | ") || "No TTS engine" };
  return false;
}

export async function stopLukaCatVoice(win = typeof window !== "undefined" ? window : null) {
  try {
    await win?.Capacitor?.Plugins?.LukaSpeech?.stopSpeaking?.();
  } catch {
    // ignore
  }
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
    await win?.Capacitor?.Plugins?.LukaSpeech?.stop?.();
  } catch {
    // ignore
  }
  try {
    await win?.Capacitor?.Plugins?.SpeechRecognition?.stop?.();
  } catch {
    // ignore
  }
}

/**
 * Listens SILENTLY IN THE BACKGROUND inside the Android APK (`popup: false`) —
 * Uses our custom native `LukaSpeech` bilingual plugin FIRST (simultaneous `si-LK` + `en-US`
 * + Android 14+ live language switching + real-time partial transcripts & voice RMS level!),
 * falling back cleanly to `@capacitor-community/speech-recognition` (`popup: false`) if needed.
 */
export async function listenLukaVoiceCommand({
  lang,
  onSpeechStart,
  onSpeechEnd,
  onPartial,
  onVoiceLevel,
  commandMatcher,
  win = typeof window !== "undefined" ? window : null,
} = {}) {
  if (!isNativeAndroidApk(win)) {
    return { ok: false, error: "Voice commands are available in the Android APK." };
  }

  const primaryLanguage = lang || getVoiceInputLang();

  // 1. Preferred: Custom Native Bilingual `LukaSpeech` Plugin (simultaneous Sinhala + English, zero popup!)
  const LukaSR = win?.Capacitor?.Plugins?.LukaSpeech;
  if (LukaSR && typeof LukaSR.startBilingual === "function") {
    const handles = [];
    try {
      const avail = await LukaSR.available?.();
      if (avail && avail.available === false) {
        return { ok: false, error: "Speech recognition service not available on this phone." };
      }
      let perm = await LukaSR.checkPermissions();
      if (perm?.microphone !== "granted") {
        perm = await LukaSR.requestPermissions();
      }
      if (perm?.microphone !== "granted") {
        return { ok: false, error: "Microphone permission is needed for Luka voice commands." };
      }

      await stopLukaCatVoice(win);

      if (typeof LukaSR.addListener === "function") {
        try {
          handles.push(
            await LukaSR.addListener("listeningState", (ev) => {
              if (ev?.status === "started") onSpeechStart?.();
              else if (ev?.status === "stopped") onSpeechEnd?.();
            })
          );
          if (onPartial) {
            handles.push(
              await LukaSR.addListener("lukaPartial", (ev) => {
                if (ev?.text) onPartial(String(ev.text));
              })
            );
          }
          if (onVoiceLevel) {
            handles.push(
              await LukaSR.addListener("lukaVoiceLevel", (ev) => {
                if (typeof ev?.rms === "number") onVoiceLevel(ev.rms);
              })
            );
          }
        } catch {
          // ignore optional listeners
        }
      }

      const result = await LukaSR.startBilingual({
        primaryLanguage,
        fallbackLanguage: primaryLanguage === "si-LK" ? "en-US" : "si-LK",
      });
      const matches = Array.isArray(result?.matches) ? result.matches : [];
      const confidences = Array.isArray(result?.confidences) ? result.confidences : [];
      const detectedLang = result?.detectedLanguage || result?.language || primaryLanguage;
      const transcript = pickBestTranscriptCandidate(matches, commandMatcher, confidences, detectedLang);
      if (!transcript) {
        return { ok: false, error: "Luka didn't catch that — tap 🎤 and speak again!" };
      }
      return {
        ok: true,
        transcript,
        matches,
        language: detectedLang,
      };
    } catch (err) {
      const msg = String(err?.message || "Voice listening stopped.");
      // If user manually stopped or denied permission, return right away;
      // otherwise fall through to community SpeechRecognition as a Stage-5 backup!
      const fatalForFallback = /permission|stopped|didn't catch|didn't hear/i.test(msg);
      if (fatalForFallback || !win?.Capacitor?.Plugins?.SpeechRecognition) {
        return { ok: false, error: msg };
      }
    } finally {
      for (const h of handles) {
        try {
          await h?.remove?.();
        } catch {
          // ignore
        }
      }
      onSpeechEnd?.();
    }
  }

  // 2. Fallback: `@capacitor-community/speech-recognition` in background mode (`popup: false`)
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
        language: primaryLanguage,
        maxResults: 5,
        partialResults: false,
        popup: false,
      });
      const matches = Array.isArray(result?.matches) ? result.matches : [];
      const transcript = pickBestTranscriptCandidate(matches, commandMatcher, [], primaryLanguage);
      if (!transcript) {
        return { ok: false, error: "Luka didn't catch that — tap 🎤 and speak again!" };
      }
      return { ok: true, transcript, matches, language: primaryLanguage };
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

  // 3. Fallback to Web Speech API inside WebView if plugin missing
  const WebSR = win?.SpeechRecognition || win?.webkitSpeechRecognition;
  if (!WebSR) {
    return { ok: false, error: "Voice recognition is unavailable on this device." };
  }

  return new Promise((resolve) => {
    try {
      const rec = new WebSR();
      rec.lang = primaryLanguage;
      rec.interimResults = false;
      rec.maxAlternatives = 3;
      rec.onstart = () => onSpeechStart?.();
      rec.onend = () => onSpeechEnd?.();
      rec.onresult = (e) => {
        const transcript = String(e.results?.[0]?.[0]?.transcript || "").trim();
        resolve(transcript ? { ok: true, transcript, language: primaryLanguage } : { ok: false, error: "Didn't catch that." });
      };
      rec.onerror = () => resolve({ ok: false, error: "Could not hear voice clearly." });
      rec.start();
    } catch {
      onSpeechEnd?.();
      resolve({ ok: false, error: "Could not start microphone." });
    }
  });
}
