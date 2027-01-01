/**
 * Luka — Autonomous, Real-Cat Roaming Black Cat Spirit Familiar + Sleep + 1-Minute Wild Beast Rampage.
 * Exact Gesture & Behavior Specification:
 * - Roams smoothly all over the screen with velocity-eased gliding, natural blinking, ear twitches & banking tilt.
 * - Catch Luka (touch/tap once) -> stays put right where caught for 10 full seconds (`CAUGHT_STAY_MS = 10000`).
 * - Tap & Hold for 1 second (`HOLD_TO_MOVE_MS = 1000`) -> visual hold ring fills -> drag to MOVE Luka anywhere!
 * - Drag/rub across Luka WITHOUT holding 1 second -> PETS Luka (purring eyes, blush cheeks, rising hearts)!
 * - Double-tap on Luka -> opens Luka's Familiar Menu & Ask-Luka intelligent assistant panel!
 * - Sleep Mode (🌙 Sleep / ☀️ Wake) -> curls up peacefully on a moonbeam pillow with closed eyes, rhythmic breathing & floating Zzz.
 * - If ignored for 1 full minute (`BEAST_TRIGGER_MS = 60000`), transforms into a Giant Wild Witch-Beast
 *   that pounces across the page, slashes/cracks and eats UI cards visually (NEVER deleting user data!).
 *   Petting Luka 5 times (`BEAST_PETS_TO_CALM = 5`) shrinks & calms him and magically restores all cards.
 */

import { decideNextAction, getDaySummary, sortGoals } from "../domain/algorithms.js";
import {
  computeEnglishCoachRank,
  getEnglishCoachProfile,
} from "../domain/lukaEnglishCoach.js";
import {
  askLukaBrain,
  computeLukaHitReaction,
  generateLukaBeastCalmLine,
  generateLukaBeastLine,
  generateLukaBotherLine,
  generateLukaIdleThought,
  generateLukaPetResponse,
} from "../domain/minaBrain.js";
import {
  askLukaSmart,
  clearLukaAiHistory,
  generateLukaAiIdleThought,
  getActiveAiProviderInfo,
  getLastUserLanguage,
  getLukaChatHistory,
  isLukaNvidiaAiReady,
} from "../services/lukaNvidiaAi.js";
import {
  formatMistakeCoachReply,
  inspectUserActivityIssue,
  parseLocalVoiceOrTextCommand,
} from "../services/lukaAgentActions.js";
import {
  getLastVoiceDiagnostic,
  getVoiceInputLang,
  isLukaVoiceOutputEnabled,
  listenLukaVoiceCommand,
  setLukaVoiceOutputEnabled,
  setVoiceInputLang,
  speakLukaCatVoice,
  stopLukaCatVoice,
  stopLukaVoiceListening,
} from "../services/lukaVoice.js";
import { isNativeAndroidApk } from "../services/nativeAndroid.js";
import { esc } from "../utils/format.js";
import { decorateSpookyBranches } from "./branchBorders.js";
import { icon } from "./icons.js";

export const IDLE_TALK_MS = 4000;
export const HOLD_TO_MOVE_MS = 1000;
export const CAUGHT_STAY_MS = 10000;
export const DOUBLE_TAP_MS = 380;
export const BEAST_TRIGGER_MS = 60000;
export const BEAST_WARNING_MS = 45000;
export const APK_BEAST_TRIGGER_MS = 300000; // 5 minutes exclusively in Android APK!
export const APK_BEAST_WARNING_MS = 270000;
export const BEAST_PETS_TO_CALM = 5;

export function getBeastTiming(win = typeof window !== "undefined" ? window : null) {
  if (isNativeAndroidApk(win)) {
    return { triggerMs: APK_BEAST_TRIGGER_MS, warningMs: APK_BEAST_WARNING_MS };
  }
  return { triggerMs: BEAST_TRIGGER_MS, warningMs: BEAST_WARNING_MS };
}

export function classifyMinaGesture({ elapsedMs, moveDistPx, isSecondTapWithinWindow }) {
  if (elapsedMs >= HOLD_TO_MOVE_MS) return "move";
  if (moveDistPx >= 10) return "pet";
  if (isSecondTapWithinWindow) return "open-menu";
  return "catch-tap";
}
export const classifyLukaGesture = classifyMinaGesture;

export function isMinaSleepingState(state) {
  return Boolean(state?.profile?.mina?.muted);
}
export const isLukaSleepingState = isMinaSleepingState;

export function computeBeastStage({ ignoredMs, beastPets = 0, isMobile = false }) {
  if (ignoredMs < BEAST_TRIGGER_MS) {
    return { active: false, level: 0, scale: 1, calmed: false };
  }
  if (beastPets >= BEAST_PETS_TO_CALM) {
    return { active: false, level: 0, scale: 1, calmed: true };
  }
  const overSec = Math.max(0, (ignoredMs - BEAST_TRIGGER_MS) / 1000);
  const level = Math.min(4, 1 + Math.floor(overSec / 4));
  const rawScale = 1.44 + level * 0.2 - beastPets * 0.14;
  const maxScale = isMobile ? 1.82 : 2.24;
  const scale = Math.max(1.16, Math.min(maxScale, Number(rawScale.toFixed(2))));
  return { active: true, level, scale, calmed: false };
}

const PAGE_LINES = {
  Home: [
    "Back at base! Let's tick one tiny ritual and feel iconic. 🐾",
    "Zero things knocked off your desk today — you're welcome, queen!",
  ],
  Calendar: [
    "Every square ahead is a fresh plot twist waiting for you! 💜",
    "Time-traveling through 2027? Don't forget Luka's head pats!",
  ],
  Progress: [
    "Look at those bars climbing — messy progress still beats standing still! 🔥",
    "Luka's favorite cat toy is watching your weekly score go up!",
  ],
  Habits: [
    "Missed a day? Shake it off — icons restart and build a bigger streak! ⚡",
    "My habit is napping 16 hours. Yours are way cooler!",
  ],
  Goals: [
    "Luka believes in every single goal here — never give up! 🌙",
    "Big dreams scare normal people. Good thing we're witch-coded! ✨",
  ],
  Journal: [
    "Spill the tea here — quiet moonlight, zero judgment, Luka's listening. 💜",
    "Dear diary: my human is unstoppable and Luka looks adorable.",
  ],
  Mood: [
    "Whatever you feel right now is valid — Luka's right beside you! 💜",
    "Grumpy mood? Hiss softly at the screen. Cat-approved therapy! 😼",
  ],
  Money: [
    "Tracking every rupee like a rich auntie in the making! 💸✨",
    "Remember: imaginary salmon treats for Luka count as essentials! 🐟",
  ],
  Reminders: [
    "Set a reminder and Luka will poke you right on time — minus the claws! 🐾",
  ],
  Profile: [
    "Spell-room settings! Test Luka's live device bells or sync to the cloud here. ✨",
  ],
};

const TASK_CHEERS = [
  "BOOM!! Another ritual crushed — Luka is literally doing backflips! ⚡",
  "Look at you go, unstoppable legend! Never give up! 🔥",
  "One more checked off! If Luka had thumbs I'd be clapping right now! 🐾",
  "So proud of you — every single tick makes future-you glow! 💜",
];

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * XSS-safe lightweight Markdown renderer for Luka's Gemini/ChatGPT-style replies
 * (escapes ALL HTML first via `esc`, then formats bold, inline code, and line breaks).
 */
function renderChatMarkdown(text) {
  return esc(String(text || ""))
    .replace(/^#{1,4}\s+/gm, "")
    .replace(/`([^`\n]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|\n)[-*]\s+/g, "$1• ")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/\n/g, "<br>");
}

function playBeastChompSound(enabled) {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.18);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
    setTimeout(() => ctx.close().catch(() => {}), 350);
  } catch {
    // Ignore autoplay restriction before user gesture
  }
}

class BeastFxCanvas {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.slashes = [];
    this.particles = [];
    this.rafId = null;
    this.active = false;
  }

  ensureMounted() {
    if (this.canvas || typeof document === "undefined") return;
    const c = document.createElement("canvas");
    c.className = "beast-fx-canvas";
    c.setAttribute("aria-hidden", "true");
    document.body.append(c);
    this.canvas = c;
    this.ctx = c.getContext("2d");
    this.resize();
    window.addEventListener("resize", () => this.resize(), { passive: true });
  }

  resize() {
    if (!this.canvas || !this.ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = window.innerWidth || 390;
    const h = window.innerHeight || 844;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  spawnClawSlash(x, y, width = 140) {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
    this.ensureMounted();
    const isMobile = (window.innerWidth || 1024) <= 768;
    const span = Math.min(180, Math.max(85, width * 0.65));

    for (let i = -1; i <= 1; i++) {
      this.slashes.push({
        x: x + i * 16,
        y: y + i * 12,
        len: span * (i === 0 ? 1.15 : 0.92),
        angle: -0.68 + (Math.random() - 0.5) * 0.14,
        born: performance.now() + (i + 1) * 35,
        dur: 420,
      });
    }

    const count = isMobile ? 12 : 20;
    const palette = ["#090412", "#a855f7", "#f43f5e", "#fbbf24", "#e879f9"];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.4 + Math.random() * 5.2;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 36,
        y: y + (Math.random() - 0.5) * 28,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 2.1,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.28,
        size: 3 + Math.random() * 5.2,
        color: palette[i % palette.length],
        life: 1,
        decay: 0.024 + Math.random() * 0.018,
        shape: "shard",
      });
    }
    this.startLoop();
  }

  spawnCalmSparkles(x, y, count = 16) {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
    this.ensureMounted();
    const palette = ["#e879f9", "#c084fc", "#fbbf24", "#f472b6", "#ffffff"];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 3.6;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 1.8,
        rot: 0,
        vrot: 0.08,
        size: 2.5 + Math.random() * 3.8,
        color: palette[i % palette.length],
        life: 1,
        decay: 0.02 + Math.random() * 0.014,
        shape: "star",
      });
    }
    this.startLoop();
  }

  startLoop() {
    if (this.active) return;
    this.active = true;
    const step = (now) => {
      if (!this.ctx || !this.canvas) {
        this.active = false;
        return;
      }
      const w = window.innerWidth || 390;
      const h = window.innerHeight || 844;
      this.ctx.clearRect(0, 0, w, h);

      for (let i = this.slashes.length - 1; i >= 0; i--) {
        const s = this.slashes[i];
        const elapsed = now - s.born;
        if (elapsed < 0) continue;
        if (elapsed > s.dur) {
          this.slashes.splice(i, 1);
          continue;
        }
        const t = elapsed / s.dur;
        const swipe = Math.min(1, t * 2.6);
        const alpha = t < 0.35 ? 1 : Math.max(0, 1 - (t - 0.35) / 0.65);

        this.ctx.save();
        this.ctx.translate(s.x, s.y);
        this.ctx.rotate(s.angle);
        this.ctx.globalAlpha = alpha;

        const half = s.len * 0.5;
        const curEnd = -half + s.len * swipe;

        this.ctx.strokeStyle = "#f43f5e";
        this.ctx.lineWidth = 7 * (1 - t * 0.45);
        this.ctx.lineCap = "round";
        this.ctx.beginPath();
        this.ctx.moveTo(-half, 0);
        this.ctx.quadraticCurveTo(0, -10, curEnd, 0);
        this.ctx.stroke();

        this.ctx.strokeStyle = "#fef08a";
        this.ctx.lineWidth = 2.4 * (1 - t * 0.4);
        this.ctx.beginPath();
        this.ctx.moveTo(-half, 0);
        this.ctx.quadraticCurveTo(0, -10, curEnd, 0);
        this.ctx.stroke();

        this.ctx.restore();
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.shape === "shard" ? 0.22 : -0.02;
        p.rot += p.vrot;
        p.life -= p.decay;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        this.ctx.save();
        this.ctx.translate(p.x, p.y);
        this.ctx.rotate(p.rot);
        this.ctx.globalAlpha = Math.max(0, p.life);
        this.ctx.fillStyle = p.color;
        if (p.shape === "shard") {
          this.ctx.beginPath();
          this.ctx.moveTo(-p.size, -p.size * 0.5);
          this.ctx.lineTo(p.size, 0);
          this.ctx.lineTo(-p.size * 0.3, p.size * 0.85);
          this.ctx.closePath();
          this.ctx.fill();
          this.ctx.strokeStyle = "#c084fc";
          this.ctx.lineWidth = 0.8;
          this.ctx.stroke();
        } else {
          this.ctx.beginPath();
          this.ctx.arc(0, 0, p.size * 0.6, 0, Math.PI * 2);
          this.ctx.fill();
        }
        this.ctx.restore();
      }

      if (this.slashes.length > 0 || this.particles.length > 0) {
        this.rafId = requestAnimationFrame(step);
      } else {
        this.active = false;
        this.ctx.clearRect(0, 0, w, h);
      }
    };
    this.rafId = requestAnimationFrame(step);
  }
}

function renderLukaSvg() {
  const ringR = 36;
  const ringC = (2 * Math.PI * ringR).toFixed(1);
  return `
    <svg class="spirit-svg" width="66" height="66" viewBox="0 0 80 80" aria-hidden="true">
      <defs>
        <radialGradient id="spiritAura" cx="50%" cy="52%" r="48%">
          <stop offset="0%" stop-color="#c084fc" stop-opacity="0.62"/>
          <stop offset="55%" stop-color="#7c3aed" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="#7c3aed" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="beastAura" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#f43f5e" stop-opacity="0.82"/>
          <stop offset="50%" stop-color="#9333ea" stop-opacity="0.45"/>
          <stop offset="100%" stop-color="#9333ea" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="spiritBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#140924"/>
          <stop offset="70%" stop-color="#090512"/>
          <stop offset="100%" stop-color="#2e1065" stop-opacity="0.92"/>
        </linearGradient>
      </defs>

      <!-- 1-Second Hold-to-Move Progress Ring -->
      <circle class="hold-ring-track" cx="40" cy="40" r="${ringR}" fill="none" stroke="#c084fc" stroke-opacity="0.25" stroke-width="3"/>
      <circle class="hold-ring-fill" cx="40" cy="40" r="${ringR}" fill="none" stroke="#fbbf24" stroke-width="3.2"
        stroke-linecap="round" stroke-dasharray="${ringC}" stroke-dashoffset="${ringC}"
        transform="rotate(-90 40 40)"/>

      <!-- Ethereal Glow Halo -->
      <circle cx="40" cy="42" r="34" fill="url(#spiritAura)" class="spirit-halo"/>

      <!-- Background Listening Radar Soundwaves (visible when listening — ZERO popup!) -->
      <g class="luka-soundwaves">
        <circle class="luka-wave-1" cx="40" cy="40" r="31" fill="none" stroke="#e879f9" stroke-width="1.8"/>
        <circle class="luka-wave-2" cx="40" cy="40" r="31" fill="none" stroke="#fbbf24" stroke-width="1.4"/>
      </g>

      <!-- Live Typing / Thinking Floating Sparkle Dots -->
      <g class="luka-think-dots">
        <circle class="luka-dot-1" cx="15" cy="18" r="2.1" fill="#e879f9"/>
        <circle class="luka-dot-2" cx="22" cy="14" r="2.3" fill="#c084fc"/>
        <circle class="luka-dot-3" cx="29" cy="18" r="2.1" fill="#fbbf24"/>
      </g>

      <!-- Action Automation Magic Burst Ring -->
      <g class="luka-cast-ring">
        <circle cx="40" cy="42" r="33" fill="none" stroke="#fde047" stroke-width="2" stroke-dasharray="6 5"/>
      </g>

      <!-- Cozy Moonbeam Sleep Cushion & Floating Zzz (visible while Sleeping!) -->
      <g class="mina-sleep-pillow">
        <ellipse cx="40" cy="65" rx="22" ry="6" fill="#2e1065" fill-opacity="0.72" stroke="#a855f7" stroke-opacity="0.55" stroke-width="1"/>
      </g>
      <g class="mina-sleep-zzz">
        <text class="zzz-1" x="54" y="24" fill="#d8b4fe" font-size="9" font-weight="800" font-family="sans-serif">z</text>
        <text class="zzz-2" x="61" y="16" fill="#c084fc" font-size="11" font-weight="800" font-family="sans-serif">Z</text>
        <text class="zzz-3" x="68" y="9" fill="#fbbf24" font-size="8.5" font-weight="800" font-family="sans-serif">z</text>
      </g>

      <!-- Furry Cute-Horror Wild Beast Mane, Bristling Fur & Shadow Tendrils (visible in Beast Mode!) -->
      <g class="mina-beast-flames">
        <circle cx="40" cy="42" r="39" fill="url(#beastAura)"/>
        <!-- Outer Swirling Shadow Horror Wisps -->
        <path class="luka-horror-wisps" d="M8 38 C5 25 14 14 22 18 L18 8 L29 14 L34 3 L41 11 L49 3 L53 14 L64 8 L59 19 C68 16 75 26 71 39 L78 46 L68 52 C71 62 62 71 53 67 L47 76 L40 69 L33 76 L27 67 C18 71 9 62 12 52 L2 46 Z"
          fill="#150321" fill-opacity="0.92" stroke="#f43f5e" stroke-width="1.5" stroke-linejoin="round"/>
        <!-- Inner Bristling Spiky Obsidian-Violet Fur Layer -->
        <path class="luka-beast-fur-inner" d="M14 40 L9 32 L18 29 L14 20 L24 22 L25 12 L34 18 L40 9 L46 18 L55 12 L56 22 L66 20 L62 29 L71 32 L66 40 L72 48 L63 53 L66 62 L55 60 L50 69 L40 64 L30 69 L25 60 L14 62 L17 53 L8 48 Z"
          fill="#220636" fill-opacity="0.95" stroke="#c084fc" stroke-width="1.25" stroke-linejoin="round"/>
        <!-- Puffed Bottle-Brush Spiky Horror Tail -->
        <path class="luka-beast-tail" d="M53 56 L62 50 L60 44 L69 40 L64 33 L73 27 L65 23 L70 15 L60 19 L57 28 L61 35 L55 42 L57 49 Z"
          fill="#140421" stroke="#f43f5e" stroke-width="1.35" stroke-linejoin="round"/>
        <!-- Floating Cute-Horror Spirit Embers -->
        <circle class="luka-horror-orb-1" cx="10" cy="20" r="2.4" fill="#f43f5e"/>
        <circle class="luka-horror-orb-2" cx="70" cy="18" r="2.2" fill="#e879f9"/>
        <path class="luka-horror-orb-3" d="M11 60l1.5 3 3 1.5-3 1.5-1.5 3-1.5-3-3-1.5 3-1.5Z" fill="#fde047"/>
      </g>

      <!-- Orbiting Sparks -->
      <g class="spirit-sparks">
        <circle cx="14" cy="30" r="2.2" fill="#e879f9"/>
        <circle cx="67" cy="24" r="1.9" fill="#fbbf24"/>
        <path d="M65 54l1.4 3.2 3.2 1.4-3.2 1.4-1.4 3.2-1.4-3.2-3.2-1.4 3.2-1.4 1.4-3.2Z" fill="#d8b4fe"/>
      </g>

      <!-- Animated Swishing Ghostly Tail -->
      <path class="spirit-tail" d="M51 55c12 1 18-8 15-18-2-6-9-6-7-13" fill="none" stroke="#150929" stroke-width="6.5" stroke-linecap="round"/>
      <path class="spirit-tail" d="M51 55c12 1 18-8 15-18-2-6-9-6-7-13" fill="none" stroke="#c084fc" stroke-opacity="0.72" stroke-width="1.35" stroke-linecap="round"/>

      <g class="spirit-body-group">
        <!-- Tiny Witch Hat -->
        <path d="M25 24c9 2.4 21 2.4 30 0-4-2-8-3-15-3s-11 1-15 3Z" fill="#220e40" stroke="#c084fc" stroke-opacity="0.75" stroke-width="1"/>
        <path d="M31 23 39 7l10 16" fill="#180a30" stroke="#c084fc" stroke-opacity="0.75" stroke-width="1" stroke-linejoin="round"/>
        <path d="M32.5 20.5c5 1 10 1 15 0" stroke="#fbbf24" stroke-width="1.5" stroke-linecap="round"/>

        <!-- Cute-Horror Curved Shadow Horns (visible in Beast Mode!) -->
        <g class="luka-beast-horns">
          <path d="M27 25 C21 18 20 11 26 7 C24 13 27 17 31 22 Z" fill="#180424" stroke="#f43f5e" stroke-width="1.35" stroke-linejoin="round"/>
          <path d="M53 25 C59 18 60 11 54 7 C56 13 53 17 49 22 Z" fill="#180424" stroke="#f43f5e" stroke-width="1.35" stroke-linejoin="round"/>
          <path d="M24.5 13 L26.5 11.5 M55.5 13 L53.5 11.5" stroke="#fda4af" stroke-width="1.1" stroke-linecap="round"/>
        </g>

        <!-- Head & Life-Like Twitching Pointed Ears -->
        <g class="luka-ear-l">
          <path d="M25 32l-2-11 9 6Z" fill="url(#spiritBody)" stroke="#c084fc" stroke-opacity="0.78" stroke-width="1.2" stroke-linejoin="round"/>
          <path d="M26 24l1.2 4.8 4-2Z" fill="#7c3aed" opacity="0.88"/>
        </g>
        <g class="luka-ear-r">
          <path d="M55 32l2-11-9 6Z" fill="url(#spiritBody)" stroke="#c084fc" stroke-opacity="0.78" stroke-width="1.2" stroke-linejoin="round"/>
          <path d="M54 24l-1.2 4.8-4-2Z" fill="#7c3aed" opacity="0.88"/>
        </g>
        <path class="mina-head" d="M25 32a16 16 0 0 1 30 0c2 9-3 16-15 16S23 41 25 32Z" fill="url(#spiritBody)" stroke="#c084fc" stroke-opacity="0.78" stroke-width="1.2" stroke-linejoin="round"/>

        <!-- Bristling Cheek & Shoulder Fur Tufts (visible in Beast Mode!) -->
        <g class="luka-beast-fur-cheeks">
          <path d="M24 35 L16 32 L21 39 L15 43 L23 45 L18 51 L27 49 Z" fill="#12041f" stroke="#c084fc" stroke-width="1.25" stroke-linejoin="round"/>
          <path d="M56 35 L64 32 L59 39 L65 43 L57 45 L62 51 L53 49 Z" fill="#12041f" stroke="#c084fc" stroke-width="1.25" stroke-linejoin="round"/>
          <path d="M28 47 L22 55 L30 57 L26 65 L35 64 L40 71 L45 64 L54 65 L50 57 L58 55 L52 47 Z" fill="#140422" stroke="#f43f5e" stroke-width="1.2" stroke-linejoin="round"/>
          <!-- Tiny Cute-Horror Forehead Crescent Sigil -->
          <path d="M38.5 26.5 a2.4 2.4 0 1 0 2.6 3.4 a1.9 1.9 0 1 1 -2.6 -3.4 Z" fill="#f43f5e"/>
        </g>

        <!-- Ethereal Body + Cute Little Paws -->
        <path d="M27 46c0 12 4 21 13 24 9-3 13-12 13-24-4 3-22 3-26 0Z" fill="url(#spiritBody)" stroke="#a855f7" stroke-opacity="0.6" stroke-width="1.15"/>
        <ellipse class="mina-paw-l" cx="33" cy="61" rx="4" ry="3" fill="#090512" stroke="#c084fc" stroke-opacity="0.6" stroke-width="1"/>
        <ellipse class="mina-paw-r" cx="47" cy="61" rx="4" ry="3" fill="#090512" stroke="#c084fc" stroke-opacity="0.6" stroke-width="1"/>

        <!-- Outstretched Sharp Glowing Horror Claws (visible in Beast Mode!) -->
        <g class="luka-beast-claws">
          <path d="M25 56 L19 62 M28 58 L23 65 M31 60 L28 67" stroke="#fda4af" stroke-width="1.9" stroke-linecap="round"/>
          <path d="M55 56 L61 62 M52 58 L57 65 M49 60 L52 67" stroke="#fda4af" stroke-width="1.9" stroke-linecap="round"/>
        </g>

        <!-- Rosy Blush Cheeks -->
        <g class="mina-blush">
          <ellipse cx="28" cy="41.5" rx="3.5" ry="1.8" fill="#f472b6" opacity="0.75"/>
          <ellipse cx="52" cy="41.5" rx="3.5" ry="1.8" fill="#f472b6" opacity="0.75"/>
        </g>

        <!-- Emotion 1: Normal / Curious Amber Eyes (with natural periodic blink!) -->
        <g class="spirit-eyes spirit-eyes-open">
          <ellipse cx="33.5" cy="36.5" rx="3.8" ry="3" fill="#fbbf24"/>
          <ellipse cx="46.5" cy="36.5" rx="3.8" ry="3" fill="#fbbf24"/>
          <g class="spirit-pupils">
            <rect x="32.9" y="34.2" width="1.3" height="4.6" rx="0.65" fill="#090512"/>
            <rect x="45.9" y="34.2" width="1.3" height="4.6" rx="0.65" fill="#090512"/>
            <circle cx="34.4" cy="35.4" r="0.85" fill="#fffbeb"/>
            <circle cx="47.4" cy="35.4" r="0.85" fill="#fffbeb"/>
          </g>
        </g>

        <!-- Emotion 2: Happy Purring Crescent Eyes (^ ^) -->
        <g class="spirit-eyes-purr">
          <path d="M29.5 37.5q4-4.2 8 0M42.5 37.5q4-4.2 8 0" fill="none" stroke="#fbbf24" stroke-width="2.4" stroke-linecap="round"/>
        </g>

        <!-- Emotion 3: Starry Giggle Eyes (✦ ✦) -->
        <g class="spirit-eyes-giggle">
          <path d="M33.5 32.5l1.1 2.8 2.8 1.1-2.8 1.1-1.1 2.8-1.1-2.8-2.8-1.1 2.8-1.1 1.1-2.8Z" fill="#fde047"/>
          <path d="M46.5 32.5l1.1 2.8 2.8 1.1-2.8 1.1-1.1 2.8-1.1-2.8-2.8-1.1 2.8-1.1 1.1-2.8Z" fill="#fde047"/>
        </g>

        <!-- Emotion 4: Dramatic Pouty / Bothering Brows -->
        <g class="spirit-brows-grumpy">
          <path d="M29 31.5l8 2.4M51 31.5l-8 2.4" stroke="#f472b6" stroke-width="1.9" stroke-linecap="round"/>
        </g>

        <!-- Emotion 5: Soft Comfort / Puppy-Cat Eyes -->
        <g class="spirit-eyes-comfort">
          <circle cx="33.5" cy="36.5" r="3.8" fill="#c084fc"/>
          <circle cx="46.5" cy="36.5" r="3.8" fill="#c084fc"/>
          <circle cx="34.8" cy="35" r="1.4" fill="#ffffff"/>
          <circle cx="47.8" cy="35" r="1.4" fill="#ffffff"/>
          <circle cx="32.2" cy="38" r="0.7" fill="#ffffff"/>
          <circle cx="45.2" cy="38" r="0.7" fill="#ffffff"/>
        </g>

        <!-- Emotion 6: Furry Cute-Horror Wild Beast Glowing Eyes + Snarling Fanged Grin -->
        <g class="spirit-eyes-beast">
          <!-- Shadowed Horror Eye Sockets -->
          <ellipse cx="32.8" cy="36.2" rx="5.6" ry="4.5" fill="#06010c" opacity="0.88"/>
          <ellipse cx="47.2" cy="36.2" rx="5.6" ry="4.5" fill="#06010c" opacity="0.88"/>
          <!-- Glowing Crimson-Magenta Horror-Cute Eyes -->
          <ellipse cx="33" cy="36.4" rx="4.6" ry="3.7" fill="#f43f5e"/>
          <ellipse cx="47" cy="36.4" rx="4.6" ry="3.7" fill="#f43f5e"/>
          <!-- Blazing Golden Slit Pupils + Cute Highlight Dot -->
          <ellipse cx="33.2" cy="36.4" rx="1.2" ry="3.2" fill="#fef08a"/>
          <ellipse cx="46.8" cy="36.4" rx="1.2" ry="3.2" fill="#fef08a"/>
          <circle cx="34.9" cy="34.7" r="1.1" fill="#ffffff"/>
          <circle cx="48.5" cy="34.7" r="1.1" fill="#ffffff"/>
          <!-- Fierce Furrowed Monster Brows -->
          <path d="M26.8 31.2 L38.4 34.8 M53.2 31.2 L41.6 34.8" stroke="#fda4af" stroke-width="2.1" stroke-linecap="round"/>
        </g>
        <g class="mina-beast-fangs">
          <!-- Wide Stitched Cute-Horror Grin + 4 Sharp Fangs -->
          <path d="M29.5 42.4 Q40 50.6 50.5 42.4 Q40 45.8 29.5 42.4 Z" fill="#3b0719" stroke="#f43f5e" stroke-width="0.9"/>
          <path d="M32 43.1 L33.8 48.2 L35.8 43.8 Z" fill="#ffffff"/>
          <path d="M37.5 44.1 L38.7 46.8 L39.8 44.2 Z" fill="#ffffff"/>
          <path d="M42.5 44.1 L41.3 46.8 L40.2 44.2 Z" fill="#ffffff"/>
          <path d="M48 43.1 L46.2 48.2 L44.2 43.8 Z" fill="#ffffff"/>
          <path d="M37.5 47.4 Q40 49.4 42.5 47.4" fill="none" stroke="#f472b6" stroke-width="1.3" stroke-linecap="round"/>
        </g>

        <!-- Emotion 7: Peaceful Closed Sleeping Eyelids (u u) -->
        <g class="spirit-eyes-sleep">
          <path d="M29.8 36.5q3.7 3.8 7.4 0M42.8 36.5q3.7 3.8 7.4 0" fill="none" stroke="#d8b4fe" stroke-width="2.1" stroke-linecap="round"/>
          <path d="M30.5 38.2l-1.2 1.2M49.5 38.2l1.2 1.2" stroke="#c084fc" stroke-width="1.2" stroke-linecap="round"/>
        </g>

        <!-- Emotion 8: Hurt / Bonked Wincing Eyes (> <) + Dizzy Stars + Teardrop -->
        <g class="spirit-eyes-hurt">
          <path d="M29.5 33.8 L36.5 36.8 L29.5 39.8" fill="none" stroke="#fbbf24" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M50.5 33.8 L43.5 36.8 L50.5 39.8" fill="none" stroke="#fbbf24" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
          <path class="luka-tear-l" d="M29.5 40.5 C28.2 42.6 28.5 44.4 29.8 44.4 C31.1 44.4 31.4 42.6 29.5 40.5 Z" fill="#38bdf8"/>
          <path class="luka-bonk-star" d="M56 17 l1.6 3.5 3.5 1.6 -3.5 1.6 -1.6 3.5 -1.6-3.5 -3.5-1.6 3.5-1.6 Z" fill="#fde047"/>
        </g>

        <!-- Emotion 9: Emotional Crying Glossy Teary Eyes -->
        <g class="spirit-eyes-crying">
          <circle cx="33.5" cy="36.8" r="4.1" fill="#93c5fd"/>
          <circle cx="46.5" cy="36.8" r="4.1" fill="#93c5fd"/>
          <circle cx="33.5" cy="36.8" r="2.2" fill="#1e1b4b"/>
          <circle cx="46.5" cy="36.8" r="2.2" fill="#1e1b4b"/>
          <circle cx="34.9" cy="35.1" r="1.4" fill="#ffffff"/>
          <circle cx="47.9" cy="35.1" r="1.4" fill="#ffffff"/>
          <path d="M29.5 31.8 Q33.5 30.2 37.5 32.8 M50.5 31.8 Q46.5 30.2 42.5 32.8" fill="none" stroke="#c084fc" stroke-width="1.6" stroke-linecap="round"/>
          <path class="luka-tear-l" d="M30.5 40.6 C29.3 43.2 29.6 45.2 31 45.2 C32.4 45.2 32.7 43.2 30.5 40.6 Z" fill="#38bdf8"/>
          <path class="luka-tear-r" d="M49.5 40.6 C48.3 43.2 48.6 45.2 50 45.2 C51.4 45.2 51.7 43.2 49.5 40.6 Z" fill="#38bdf8"/>
        </g>

        <!-- Emotion 10: Angry / Furious Crimson Eyes + Pulsing Anger Vein -->
        <g class="spirit-eyes-angry">
          <path d="M28.5 33.4 L37.8 36.4 L31.2 39.2 Z" fill="#fb7185"/>
          <path d="M51.5 33.4 L42.2 36.4 L48.8 39.2 Z" fill="#fb7185"/>
          <circle cx="33.4" cy="36.6" r="1.35" fill="#fef08a"/>
          <circle cx="46.6" cy="36.6" r="1.35" fill="#fef08a"/>
          <path d="M28.2 31.2 L38 34.8 M51.8 31.2 L42 34.8" stroke="#f43f5e" stroke-width="2.1" stroke-linecap="round"/>
          <path class="luka-anger-mark" d="M54 20 L57 23 L54 26 M61 20 L58 23 L61 26" fill="none" stroke="#f43f5e" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
        </g>

        <!-- Orchid Nose, Animated Talking Chipmunk Mouth & Crescent Collar Charm -->
        <path d="M38.6 41.2h2.8L40 42.8Z" fill="#e879f9"/>
        <g class="luka-mouth-talk">
          <ellipse class="luka-mouth-open" cx="40" cy="44.8" rx="3.1" ry="2.2" fill="#f472b6" stroke="#fde047" stroke-width="0.7"/>
          <text class="luka-note-1" x="62" y="20" fill="#fde047" font-size="9" font-weight="800">♪</text>
          <text class="luka-note-2" x="12" y="24" fill="#e879f9" font-size="8.5" font-weight="800">✦</text>
        </g>
        <path d="M32 47.5c5 2 11 2 16 0" stroke="#9333ea" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M40 49.5a2.8 2.8 0 1 0 2.5 4.2 2.2 2.2 0 1 1-2.5-4.2Z" fill="#fbbf24"/>
      </g>
    </svg>
  `;
}

export class BlackCatSpirit {
  constructor(hostEl, store) {
    this.host = hostEl;
    this.store = store;
    this.open = false;
    this.fullChatMode = false;
    this.oracleResult = null;
    this.chatReply = null;
    this.chatLog = getLukaChatHistory().map((m) => ({
      role: m.role === "assistant" ? "luka" : "user",
      text: m.content,
    }));
    this.chatThinking = false;

    // Velocity-eased real-cat roaming & 10-second catch state
    this.currentX = 40;
    this.currentY = 200;
    this.targetX = 40;
    this.targetY = 200;
    this.vx = 0;
    this.vy = 0;
    this.tiltDeg = 0;
    this.facingFlip = 1;
    this.caughtUntil = 0;
    this.nextRoamPickAt = 0;
    this.isMovingToWaypoint = false;
    this.pointerX = 0;
    this.pointerY = 0;
    this.lastRenderX = null;
    this.lastRenderY = null;
    this.lastRenderFlip = null;
    this.lastRenderTilt = null;
    this.isCoarsePointer =
      typeof window !== "undefined" && Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    this.rafId = null;

    // Gesture state: 1s hold -> drag move | quick drag/rub -> pet | double-tap -> menu
    this.pointerDown = false;
    this.pointerStartX = 0;
    this.pointerStartY = 0;
    this.pointerDownAt = 0;
    this.holdTimer = null;
    this.moveUnlocked = false;
    this.rubbedDuringGesture = false;
    this.lastPetBurstAt = 0;
    this.lastTapMs = 0;
    this.singleTapHintTimer = null;

    // Autonomous 4s idle + emotions + bother/petting state
    this.idleTimer = null;
    this.speechTimer = null;
    this.emotionTimer = null;
    this.celebrateTimer = null;
    this.speechVisible = false;
    this.speechInteracted = false;
    this.ignoredCount = 0;
    this.hitStreak = 0;
    this.lastHitAt = 0;
    this.emotion = "friendly";
    this.memory = { recentIds: [], turnCount: 0 };
    this.activeSpeechDecision = null;
    this.lastActivityX = 0;
    this.lastActivityY = 0;

    // 1-Minute Ignore Wild Witch-Beast Rampage state
    this.lastTouchAt = Date.now();
    this.beastWatchInterval = null;
    this.beastWarningShown = false;
    this.beastMode = false;
    this.beastStartedAt = 0;
    this.beastPets = 0;
    this.beastEatStep = 0;
    this.beastRampageTimer = null;
    this.beastPauseUntil = 0;
    this.eatenElements = new Set();
    this.fxCanvas = new BeastFxCanvas();
    this.vignetteEl = null;
    this.beastBannerEl = null;

    // Store milestone snapshots (including APK mistake-watcher counts)
    this.prevPage = null;
    this.prevTasksDone = -1;
    this.prevWater = -1;
    this.prevMood = "";
    this.prevTxCount = -1;
    this.prevRoutineCount = -1;
    this.prevQuickTasksToday = 0;
    this.prevRemCount = 0;
    this.prevGoalCount = 0;
    this.isListeningVoice = false;
    this.isSpeakingVoice = false;
    this.typingAnimTimer = null;
    this.actingAnimTimer = null;
  }

  isMuted() {
    return isLukaSleepingState(this.store.state);
  }

  isSleeping() {
    return this.isMuted();
  }

  isCaughtNow(now = Date.now()) {
    return this.open || this.pointerDown || this.isSleeping() || now < this.caughtUntil;
  }

  markTouched() {
    this.lastTouchAt = Date.now();
    this.beastWarningShown = false;
  }

  mount() {
    if (!this.host || typeof window === "undefined") return;

    const w = window.innerWidth || 1024;
    const h = window.innerHeight || 768;
    this.currentX = Math.max(20, w - 92);
    this.currentY = Math.max(80, h - (w <= 960 ? 155 : 120));
    this.targetX = this.currentX;
    this.targetY = this.currentY;
    this.nextRoamPickAt = Date.now() + 2600;
    this.lastTouchAt = Date.now();

    const isApk = isNativeAndroidApk();
    this.host.innerHTML = `
      <div class="cat-spirit-dock" id="catSpiritDock">
        <div class="spirit-hearts" id="spiritHearts" aria-hidden="true"></div>
        <div class="spirit-speech hidden" id="spiritSpeech" role="status" aria-live="polite"></div>
        <button type="button" class="cat-spirit-btn" id="catSpiritBtn"
          aria-label="Luka the Black Cat — rub to pet, double-tap for menu, hold 1 second to move"
          aria-expanded="false">
          ${renderLukaSvg()}
          <span class="spirit-pulse-dot" aria-hidden="true"></span>
        </button>
        ${
          isApk
            ? `<button type="button" class="luka-mic-pill" id="lukaFloatingMicBtn" aria-label="Speak voice command to Luka" title="Tap to speak to Luka (English / Sinhala)">🎤</button>`
            : ""
        }
      </div>
      <div class="spirit-popover hidden" id="spiritPopover" role="dialog" aria-label="Luka Familiar Menu"></div>
    `;

    this.dockEl = this.host.querySelector("#catSpiritDock");
    this.heartsEl = this.host.querySelector("#spiritHearts");
    this.speechEl = this.host.querySelector("#spiritSpeech");
    this.btnEl = this.host.querySelector("#catSpiritBtn");
    this.micBtnEl = this.host.querySelector("#lukaFloatingMicBtn");
    this.popoverEl = this.host.querySelector("#spiritPopover");

    this.micBtnEl?.addEventListener("click", (e) => {
      e.stopPropagation();
      this.handleVoiceCommand();
    });

    // APK Hidden Assistant: gently coach user whenever any validation/input mistake happens!
    if (isApk) {
      this.store.onToast((msg, opts) => {
        if (opts?.tone === "error" && !this.beastMode && !this.isSleeping()) {
          const coach = formatMistakeCoachReply(msg, getLastUserLanguage());
          if (coach) {
            this.setEmotion("bothering", 4500);
            this.speak(coach, { duration: 6000, trackIgnore: false, speakAloud: true });
          }
        }
      });
    }

    // Reactive Mini-Figure Typing Motion: Luka perks up, tilts & taps paws whenever user types anywhere!
    document.addEventListener("input", (e) => {
      const tag = e.target?.tagName;
      if (tag !== "INPUT" && tag !== "TEXTAREA") return;
      if (this.beastMode || this.isSleeping()) return;
      this.dockEl?.classList.add("luka-state-typing");
      clearTimeout(this.typingAnimTimer);
      this.typingAnimTimer = setTimeout(() => {
        this.dockEl?.classList.remove("luka-state-typing");
      }, 1150);
    });

    // Reactive Mini-Figure Typing Motion (bound ONCE in mount!): Luka perks up & taps paws when typing!
    if (!this.typingListenerBound) {
      this.typingListenerBound = true;
      document.addEventListener("input", (e) => {
        const tag = e.target?.tagName;
        if (tag !== "INPUT" && tag !== "TEXTAREA") return;
        if (this.beastMode || this.isSleeping()) return;
        this.dockEl?.classList.add("luka-state-typing");
        clearTimeout(this.typingAnimTimer);
        this.typingAnimTimer = setTimeout(() => {
          this.dockEl?.classList.remove("luka-state-typing");
        }, 1150);
      });
    }

    this.captureSnapshot();
    this.bindInteractions();
    if (this.isSleeping()) {
      this.setEmotion("sleeping", 0);
    }
    this.updatePositionTransform();
    this.startRealCatLoop();
    this.startBeastWatchdog();
    this.armIdleTimer();

    this.store.subscribe(() => {
      this.reactToStoreChange();
      if (this.open) this.renderPopover();
    });
  }

  /* ------------------------- Emotion State Engine ------------------------- */

  setEmotion(nextEmotion, revertAfterMs = 0) {
    clearTimeout(this.emotionTimer);
    this.emotion = nextEmotion;
    if (this.dockEl) {
      this.dockEl.classList.remove(
        "mina-purring",
        "mina-giggle",
        "mina-comfort",
        "mina-bothering",
        "mina-grabbed",
        "mina-beast",
        "mina-sleeping",
        "mina-hurt",
        "mina-crying",
        "mina-angry",
        "luka-stretching"
      );
      if (
        nextEmotion === "purring" ||
        nextEmotion === "giggle" ||
        nextEmotion === "comfort" ||
        nextEmotion === "bothering" ||
        nextEmotion === "grabbed" ||
        nextEmotion === "beast" ||
        nextEmotion === "sleeping" ||
        nextEmotion === "hurt" ||
        nextEmotion === "crying" ||
        nextEmotion === "angry"
      ) {
        this.dockEl.classList.add(`mina-${nextEmotion}`);
      }
    }
    if (revertAfterMs > 0) {
      this.emotionTimer = setTimeout(() => {
        if (this.emotion === nextEmotion && !this.beastMode) {
          this.setEmotion(this.isSleeping() ? "sleeping" : "friendly", 0);
        }
      }, revertAfterMs);
    }
  }

  setSleepMode(sleep, { silentWake = false } = {}) {
    const next = Boolean(sleep);
    if (next && this.beastMode) {
      this.calmBeast();
    }
    this.store.setMinaMuted(next);
    if (next) {
      this.isMovingToWaypoint = false;
      this.vx = 0;
      this.vy = 0;
      this.tiltDeg = 0;
      this.ignoredCount = 0;
      this.hitStreak = 0;
      this.markTouched();
      this.hideSpeech();
      this.dockEl?.classList.remove("mina-roaming", "mina-caught");
      this.setEmotion("sleeping", 0);
      this.updatePositionTransform();
    } else {
      this.markTouched();
      this.catchLuka();
      if (!silentWake) {
        this.setEmotion("giggle", 3200);
        this.dockEl?.classList.add("luka-stretching");
        setTimeout(() => this.dockEl?.classList.remove("luka-stretching"), 950);
        this.celebrate();
        this.speak("*big cat stretch* Good morning, bestie! Luka's awake and ready to slay! 🐾✨", {
          duration: 4800,
          trackIgnore: false,
        });
      }
    }
  }

  /* -------------------- 1-Minute Ignore Wild Beast Engine ----------------- */

  startBeastWatchdog() {
    clearInterval(this.beastWatchInterval);
    this.beastWatchInterval = setInterval(() => {
      if (
        typeof document === "undefined" ||
        document.visibilityState === "hidden" ||
        this.isSleeping() ||
        this.open
      ) {
        this.lastTouchAt = Date.now();
        return;
      }

      const now = Date.now();
      const ignoredMs = now - this.lastTouchAt;

      if (this.beastMode) {
        this.updateBeastScale();
        return;
      }

      const { triggerMs, warningMs } = getBeastTiming();

      if (ignoredMs >= warningMs && !this.beastWarningShown) {
        this.beastWarningShown = true;
        this.setEmotion("bothering", 0);
        const minsLabel = isNativeAndroidApk() ? "5 full minutes" : "1 full minute";
        this.speak(`30 seconds left!! Ignore Luka for ${minsLabel} and I'm turning into a GIANT WILD BEAST!! 😼🔥`, {
          showPetCta: true,
          duration: 9000,
          trackIgnore: false,
        });
      }

      if (ignoredMs >= triggerMs) {
        this.enterBeastMode();
      }
    }, 1000);
  }

  updateBeastScale() {
    if (!this.dockEl || !this.beastMode) return;
    const isMobile = (window.innerWidth || 1024) <= 768;
    const ignoredMs = BEAST_TRIGGER_MS + (Date.now() - this.beastStartedAt);
    const stage = computeBeastStage({ ignoredMs, beastPets: this.beastPets, isMobile });
    this.dockEl.style.setProperty("--beast-scale", String(stage.scale));
  }

  enterBeastMode() {
    if (this.beastMode) return;
    this.beastMode = true;
    this.beastStartedAt = Date.now();
    this.beastPets = 0;
    this.beastEatStep = 0;
    this.beastPauseUntil = 0;
    this.setOpen(false);
    this.setEmotion("beast", 0);
    this.updateBeastScale();
    this.mountBeastUi();

    this.speak(generateLukaBeastLine(0), {
      showPetCta: true,
      duration: 7500,
      trackIgnore: false,
    });

    clearInterval(this.beastRampageTimer);
    setTimeout(() => {
      if (this.beastMode) this.executeBeastPounce();
    }, 900);
    this.beastRampageTimer = setInterval(() => {
      if (!this.beastMode) return;
      if (Date.now() < this.beastPauseUntil) return;
      this.executeBeastPounce();
    }, 2400);
  }

  mountBeastUi() {
    if (typeof document === "undefined") return;
    if (!this.vignetteEl) {
      const v = document.createElement("div");
      v.className = "beast-vignette";
      v.setAttribute("aria-hidden", "true");
      document.body.append(v);
      this.vignetteEl = v;
    }
    if (!this.beastBannerEl) {
      const b = document.createElement("div");
      b.className = "beast-banner";
      b.id = "lukaBeastBanner";
      b.setAttribute("role", "alert");
      document.body.append(b);
      this.beastBannerEl = b;
    }
    this.renderBeastBanner();
  }

  renderBeastBanner() {
    if (!this.beastBannerEl) return;
    const pct = Math.round((this.beastPets / BEAST_PETS_TO_CALM) * 100);
    this.beastBannerEl.innerHTML = `
      <div class="beast-banner-row">
        <div class="beast-banner-text">
          <strong>🔥 LUKA WENT WILD!</strong>
          <span>Rub Luka or tap Pet (${this.beastPets}/${BEAST_PETS_TO_CALM}) to calm him &amp; restore cards!</span>
        </div>
        <div class="beast-banner-actions">
          <button type="button" class="btn small primary" data-beast-pet>🐾 Pet (${this.beastPets}/${BEAST_PETS_TO_CALM})</button>
          <button type="button" class="btn small ghost" data-beast-refresh title="Refresh page to restore">↻ Refresh</button>
        </div>
      </div>
      <div class="beast-calm-bar"><div class="beast-calm-fill" style="width:${pct}%"></div></div>
    `;
    this.beastBannerEl.querySelector("[data-beast-pet]")?.addEventListener("click", () => {
      this.petLuka();
    });
    this.beastBannerEl.querySelector("[data-beast-refresh]")?.addEventListener("click", () => {
      window.location.reload();
    });
  }

  pickBeastVictim() {
    const page = document.getElementById("page");
    if (!page) return null;
    const candidates = Array.from(
      page.querySelectorAll(".card, .carryover-bar, .calendar-grid-frame, .habit-tile, .inner-tile")
    ).filter((el) => {
      if (this.eatenElements.has(el) || el.classList.contains("mina-eaten")) return false;
      const rect = el.getBoundingClientRect();
      return rect.width > 60 && rect.height > 40 && rect.bottom > 40 && rect.top < window.innerHeight - 20;
    });
    if (!candidates.length) return null;
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  executeBeastPounce() {
    if (!this.beastMode) return;
    this.updateBeastScale();
    const victim = this.pickBeastVictim();

    if (!victim) {
      const w = window.innerWidth || 390;
      const h = window.innerHeight || 844;
      this.targetX = w * 0.5 - 33 + (Math.random() - 0.5) * 90;
      this.targetY = h * 0.45 - 33 + (Math.random() - 0.5) * 70;
      this.facingFlip = this.targetX < this.currentX ? -1 : 1;
      this.isMovingToWaypoint = true;
      this.speak("LUKA ATE EVERYTHING!! Rub my head to calm me down and I'll spit it all back! 😈🐾", {
        showPetCta: true,
        duration: 6000,
        trackIgnore: false,
      });
      return;
    }

    const rect = victim.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;

    this.facingFlip = cx - 33 < this.currentX ? -1 : 1;
    this.targetX = Math.max(12, Math.min(window.innerWidth - 78, cx - 33));
    this.targetY = Math.max(66, Math.min(window.innerHeight - 96, cy - 33));
    this.isMovingToWaypoint = true;

    this.dockEl?.classList.remove("mina-chomp");
    void this.dockEl?.offsetWidth;
    this.dockEl?.classList.add("mina-chomp");

    setTimeout(() => {
      if (!this.beastMode) return;
      const r2 = victim.getBoundingClientRect();
      const hitX = r2.left + r2.width * 0.5;
      const hitY = r2.top + r2.height * 0.5;

      this.fxCanvas.spawnClawSlash(hitX, hitY, r2.width);
      playBeastChompSound(this.store.state.profile?.notifications?.sound !== false);

      if (!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
        document.body.classList.remove("beast-shake");
        void document.body.offsetWidth;
        document.body.classList.add("beast-shake");
        setTimeout(() => document.body.classList.remove("beast-shake"), 240);
      }

      victim.classList.add("mina-cracked");
      this.eatenElements.add(victim);

      setTimeout(() => {
        if (!this.beastMode) return;
        victim.classList.add("mina-eaten");
        this.beastEatStep += 1;
        this.speak(generateLukaBeastLine(this.beastEatStep), {
          showPetCta: true,
          duration: 5000,
          trackIgnore: false,
        });
      }, 420);
    }, 320);
  }

  calmBeast() {
    clearInterval(this.beastRampageTimer);
    this.beastRampageTimer = null;
    this.beastMode = false;
    this.beastPets = 0;
    this.markTouched();
    this.catchLuka();
    this.dockEl?.style.setProperty("--beast-scale", "1");
    this.dockEl?.classList.remove("mina-chomp");
    this.setEmotion("purring", 5500);

    this.vignetteEl?.remove();
    this.vignetteEl = null;
    this.beastBannerEl?.remove();
    this.beastBannerEl = null;

    this.fxCanvas.spawnCalmSparkles(this.currentX + 33, this.currentY + 33, 24);
    this.spawnHearts();

    const allDamaged = new Set([
      ...this.eatenElements,
      ...document.querySelectorAll(".mina-cracked, .mina-eaten"),
    ]);
    let idx = 0;
    for (const el of allDamaged) {
      const delay = idx * 65;
      idx += 1;
      setTimeout(() => {
        el.classList.remove("mina-eaten", "mina-cracked");
        el.classList.add("mina-restoring");
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          this.fxCanvas.spawnCalmSparkles(r.left + r.width * 0.5, r.top + r.height * 0.5, 8);
        }
        setTimeout(() => el.classList.remove("mina-restoring"), 520);
      }, delay);
    }
    this.eatenElements.clear();

    this.store.petMina();
    this.celebrate();
    this.speak(generateLukaBeastCalmLine(BEAST_PETS_TO_CALM, BEAST_PETS_TO_CALM), {
      duration: 6500,
      trackIgnore: false,
    });
    this.armIdleTimer(9000);
  }

  /* -------------------- Catch & 10-Second Calm Stay ----------------------- */

  catchLuka() {
    this.markTouched();
    this.caughtUntil = Date.now() + CAUGHT_STAY_MS;
    this.isMovingToWaypoint = false;
    this.vx = 0;
    this.vy = 0;
    this.tiltDeg = 0;
    this.targetX = this.currentX;
    this.targetY = this.currentY;
    this.dockEl?.classList.remove("mina-roaming");
    this.dockEl?.classList.add("mina-caught");
  }

  pickNextRoamWaypoint() {
    const w = window.innerWidth || 1024;
    const h = window.innerHeight || 768;
    const isMobile = w <= 960;
    const minX = isMobile ? 14 : 268;
    const maxX = Math.max(minX + 40, w - 82);
    const minY = isMobile ? 64 : 26;
    const maxY = Math.max(minY + 60, h - (isMobile ? 136 : 92));

    let nx = minX + Math.random() * (maxX - minX);
    let ny = minY + Math.random() * (maxY - minY);
    for (let tries = 0; tries < 4; tries++) {
      if (Math.hypot(nx - this.currentX, ny - this.currentY) > Math.min(w, h) * 0.28) break;
      nx = minX + Math.random() * (maxX - minX);
      ny = minY + Math.random() * (maxY - minY);
    }

    this.facingFlip = nx < this.currentX ? -1 : 1;
    this.targetX = nx;
    this.targetY = ny;
    this.isMovingToWaypoint = true;
    this.dockEl?.classList.add("mina-roaming");
    this.dockEl?.classList.remove("mina-caught");
  }

  startRealCatLoop() {
    const mq = typeof window !== "undefined" ? window.matchMedia?.("(prefers-reduced-motion: reduce)") : null;
    this.prefersReducedMotion = Boolean(mq?.matches);
    mq?.addEventListener?.("change", (e) => {
      this.prefersReducedMotion = Boolean(e.matches);
    });

    let lastTickTs = 0;
    const tick = (ts) => {
      this.rafId = requestAnimationFrame(tick);
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;

      // Throttle idle/caught mobile frames to ~30fps so mobile scrolling & typing stay buttery-smooth!
      const isIdleStatic = !this.isMovingToWaypoint && !this.moveUnlocked && !this.beastMode;
      if (this.isCoarsePointer && isIdleStatic && ts - lastTickTs < 34) return;
      lastTickTs = ts;

      const now = Date.now();
      const reduced = this.prefersReducedMotion || this.store.state.profile.ambientMotion === false;

      if (!this.moveUnlocked) {
        if (this.beastMode) {
          if (this.isMovingToWaypoint) {
            const dx = this.targetX - this.currentX;
            const dy = this.targetY - this.currentY;
            const dist = Math.hypot(dx, dy);
            if (dist < 6) {
              this.currentX = this.targetX;
              this.currentY = this.targetY;
              this.vx = 0;
              this.vy = 0;
              this.tiltDeg = 0;
              this.isMovingToWaypoint = false;
            } else {
              const step = Math.min(dist, 6.4);
              this.currentX += (dx / dist) * step;
              this.currentY += (dy / dist) * step;
              this.tiltDeg = Math.max(-7, Math.min(7, (dx / dist) * 6));
            }
          }
        } else if (this.isSleeping()) {
          return;
        } else if (this.isCaughtNow(now)) {
          this.dockEl?.classList.remove("mina-roaming");
          this.dockEl?.classList.add("mina-caught");
          this.tiltDeg *= 0.82;
          if (Math.abs(this.tiltDeg) < 0.1) this.tiltDeg = 0;
        } else if (!reduced) {
          this.dockEl?.classList.remove("mina-caught");
          if (this.isMovingToWaypoint) {
            const dx = this.targetX - this.currentX;
            const dy = this.targetY - this.currentY;
            const dist = Math.hypot(dx, dy);
            if (dist < 3.5) {
              this.currentX = this.targetX;
              this.currentY = this.targetY;
              this.vx = 0;
              this.vy = 0;
              this.tiltDeg = 0;
              this.isMovingToWaypoint = false;
              this.dockEl?.classList.remove("mina-roaming");
              this.nextRoamPickAt = now + 2200 + Math.random() * 2400;
            } else {
              // Smooth ease-in/out velocity interpolation for butter-smooth cat prowl!
              const maxSpeed = this.emotion === "bothering" ? 3.2 : 2.15;
              const desiredSpeed = Math.min(maxSpeed, Math.max(0.65, dist * 0.06));
              const desiredVx = (dx / dist) * desiredSpeed;
              const desiredVy = (dy / dist) * desiredSpeed;
              this.vx += (desiredVx - this.vx) * 0.14;
              this.vy += (desiredVy - this.vy) * 0.14;
              this.currentX += this.vx;
              this.currentY += this.vy;
              this.tiltDeg = Math.max(-5, Math.min(5, this.vx * 1.9));
            }
          } else if (now >= this.nextRoamPickAt) {
            this.pickNextRoamWaypoint();
          }
        }
        this.updatePositionTransform();
      }

      if (!reduced && !this.isCoarsePointer && this.dockEl && this.emotion === "friendly") {
        const pupils = this.dockEl.querySelector(".spirit-pupils");
        if (pupils && this.pointerX) {
          const cx = this.currentX + 33;
          const cy = this.currentY + 33;
          const angle = Math.atan2(this.pointerY - cy, this.pointerX - cx);
          const ox = Math.cos(angle) * 1.5 * this.facingFlip;
          const oy = Math.sin(angle) * 1.1;
          pupils.setAttribute("transform", `translate(${ox.toFixed(2)} ${oy.toFixed(2)})`);
        }
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  updatePositionTransform() {
    if (!this.dockEl) return;
    const rx = Math.round(this.currentX * 10) / 10;
    const ry = Math.round(this.currentY * 10) / 10;
    const rt = Math.round(this.tiltDeg * 10) / 10;
    if (rx !== this.lastRenderX || ry !== this.lastRenderY) {
      this.lastRenderX = rx;
      this.lastRenderY = ry;
      this.dockEl.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
    }
    if (this.facingFlip !== this.lastRenderFlip || rt !== this.lastRenderTilt) {
      this.lastRenderFlip = this.facingFlip;
      this.lastRenderTilt = rt;
      const svg = this.dockEl.querySelector(".spirit-svg");
      if (svg) {
        svg.style.setProperty("--mina-flip", String(this.facingFlip));
        svg.style.setProperty("--luka-tilt", `${rt}deg`);
      }
    }
  }

  /* ----------------------- 4-Second Inactivity Engine ---------------------- */

  noteUserActivity() {
    clearTimeout(this.idleTimer);
    this.armIdleTimer();
  }

  armIdleTimer(delay = IDLE_TALK_MS) {
    clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => this.onUserIdleFor4Sec(), delay);
  }

  async onUserIdleFor4Sec() {
    if (
      this.beastMode ||
      this.isSleeping() ||
      this.open ||
      this.speechVisible ||
      this.pointerDown ||
      (typeof document !== "undefined" && document.visibilityState === "hidden")
    ) {
      this.armIdleTimer(4500);
      return;
    }

    if (this.ignoredCount >= 2) {
      this.enterBotherMode();
      return;
    }

    // Inside Android APK with NVIDIA AI enabled: periodically generate a fresh AI thought!
    let thought = null;
    if (isLukaNvidiaAiReady() && this.memory.turnCount % 3 === 1) {
      thought = await generateLukaAiIdleThought(this.store.state, this.store.ui);
    }
    if (!thought) {
      thought = generateLukaIdleThought(this.store.state, this.store.ui, this.memory, new Date());
    }
    if (this.beastMode || this.isSleeping() || this.open || this.pointerDown) return;

    if (thought.id) {
      this.memory.recentIds.push(thought.id);
      if (this.memory.recentIds.length > 10) this.memory.recentIds.shift();
    }
    this.memory.turnCount += 1;

    if (thought.emotion) this.setEmotion(thought.emotion, 5500);
    this.speak(thought.text, {
      decision: thought.decision || null,
      duration: 6500,
      trackIgnore: true,
    });
  }

  enterBotherMode() {
    if (this.beastMode) return;
    this.setEmotion("bothering", 0);
    this.speak(generateLukaBotherLine(this.ignoredCount), {
      showPetCta: true,
      duration: 8500,
      trackIgnore: true,
    });
  }

  petLuka({ quietBurst = false } = {}) {
    if (this.beastMode) {
      this.beastPets += 1;
      this.beastPauseUntil = Date.now() + 2100;
      this.spawnHearts();
      this.fxCanvas.spawnCalmSparkles(this.currentX + 33, this.currentY + 33, 12);
      this.updateBeastScale();
      this.renderBeastBanner();
      if (this.beastPets >= BEAST_PETS_TO_CALM) {
        this.calmBeast();
      } else if (!quietBurst) {
        this.speak(generateLukaBeastCalmLine(this.beastPets, BEAST_PETS_TO_CALM), {
          showPetCta: true,
          duration: 4500,
          trackIgnore: false,
        });
      }
      return;
    }

    if (this.isSleeping()) {
      this.markTouched();
      this.spawnHearts();
      if (!quietBurst) {
        this.speak("Zzz… mrrp~ 💜 (double-tap Luka → Wake to wake me up!)", {
          duration: 3200,
          trackIgnore: false,
          forceWhileSleeping: true,
        });
      }
      return;
    }

    this.catchLuka();
    const wasBothering = this.emotion === "bothering";
    const wasHurtOrAngry = this.hitStreak > 0 || this.emotion === "hurt" || this.emotion === "crying" || this.emotion === "angry";
    this.ignoredCount = 0;
    this.hitStreak = 0;
    this.speechInteracted = true;
    this.setEmotion("purring", 4500);
    this.spawnHearts();

    if (quietBurst) return;

    const affection = this.store.petMina();
    this.celebrate();
    const reply = wasHurtOrAngry
      ? "Sniff… okay, Luka forgives you because your pets are magical! Please don't bonk me again! 🥺💜"
      : generateLukaPetResponse(affection);
    this.speak(wasBothering || wasHurtOrAngry ? reply : `${reply} (♥ ${affection})`, {
      duration: 5500,
      trackIgnore: false,
    });
    if (this.open) this.renderPopover();
    this.armIdleTimer(9000);
  }

  /**
   * 1x Tap = Hit Luka! Reacts immediately even when sleeping, and escalates emotionally & angrily on continuous hits!
   */
  hitLuka() {
    if (this.beastMode) {
      this.triggerHitRecoil();
      this.spawnHitBurst("angry");
      this.playLukaBonkSqueak(5);
      this.speak("ROAR!! Don't hit a Wild Beast — RUB/PET me gently to calm me down!! 😈🔥", {
        showPetCta: true,
        duration: 4200,
        trackIgnore: false,
      });
      return;
    }

    const now = Date.now();
    const wasSleeping = this.isSleeping();
    if (wasSleeping) {
      this.setSleepMode(false, { silentWake: true });
    }

    if (now - this.lastHitAt > 16000) {
      this.hitStreak = 1;
    } else {
      this.hitStreak += 1;
    }
    this.lastHitAt = now;
    this.catchLuka();
    this.ignoredCount = 0;

    const reaction = computeLukaHitReaction({
      hitStreak: this.hitStreak,
      wasSleeping,
    });

    this.triggerHitRecoil();
    this.spawnHitBurst(reaction.stage);
    this.playLukaBonkSqueak(this.hitStreak);

    if (reaction.triggerBeast) {
      this.hitStreak = 0;
      this.enterBeastMode();
      this.speak(reaction.text, {
        showPetCta: true,
        duration: 6500,
        trackIgnore: false,
        speakAloud: isNativeAndroidApk() && isLukaVoiceOutputEnabled(),
      });
      return;
    }

    this.setEmotion(reaction.emotion, reaction.emotion === "angry" ? 8000 : 6500);
    this.speak(reaction.text, {
      showPetCta: true,
      duration: 5800,
      trackIgnore: false,
      speakAloud: isNativeAndroidApk() && isLukaVoiceOutputEnabled(),
    });
    this.armIdleTimer(9000);
  }

  triggerHitRecoil() {
    if (!this.dockEl) return;
    this.dockEl.classList.remove("luka-hit-recoil");
    void this.dockEl.offsetWidth;
    this.dockEl.classList.add("luka-hit-recoil");
    clearTimeout(this.hitRecoilTimer);
    this.hitRecoilTimer = setTimeout(() => {
      this.dockEl?.classList.remove("luka-hit-recoil");
    }, 460);
  }

  spawnHitBurst(stage) {
    if (!this.heartsEl) return;
    const sets = {
      "sleep-hit": ["💥", "💢", "💤", "🥺"],
      hurt: ["💥", "😿", "⭐", "💢"],
      crying: ["😢", "💔", "💧", "😿"],
      angry: ["💢", "🔥", "😾", "⚡"],
      furious: ["🔥", "💢", "⚡", "😈"],
      "beast-rage": ["🔥", "💥", "💢", "😈"],
    };
    const symbols = sets[stage] || sets.hurt;
    for (let i = 0; i < 6; i++) {
      const s = document.createElement("span");
      s.className = "spirit-heart-pop spirit-hit-pop";
      s.textContent = symbols[i % symbols.length];
      s.style.left = `${6 + Math.random() * 50}px`;
      s.style.animationDelay = `${i * 55}ms`;
      this.heartsEl.append(s);
      setTimeout(() => s.remove(), 1100);
    }
  }

  playLukaBonkSqueak(streak = 1) {
    if (typeof window === "undefined") return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      if (streak >= 3) {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(210, now + 0.16);
      } else {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(980, now);
        osc.frequency.exponentialRampToValueAtTime(1420, now + 0.05);
        osc.frequency.exponentialRampToValueAtTime(580, now + 0.18);
      }
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.07, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);
      setTimeout(() => ctx.close().catch(() => {}), 300);
    } catch {
      // Ignore autoplay errors
    }
  }

  spawnHearts() {
    if (!this.heartsEl) return;
    const symbols = ["💜", "✨", "🐾", "💖"];
    for (let i = 0; i < 5; i++) {
      const s = document.createElement("span");
      s.className = "spirit-heart-pop";
      s.textContent = symbols[i % symbols.length];
      s.style.left = `${10 + Math.random() * 44}px`;
      s.style.animationDelay = `${i * 70}ms`;
      this.heartsEl.append(s);
      setTimeout(() => s.remove(), 1150);
    }
  }

  /* ------------------ Exact Gestures: 1s Hold-Move | Rub-Pet | 2x Tap ----- */

  bindInteractions() {
    ["pointerdown", "keydown", "input", "scroll"].forEach((evt) => {
      window.addEventListener(evt, () => this.noteUserActivity(), { passive: true });
    });

    window.addEventListener(
      "pointermove",
      (e) => {
        this.pointerX = e.clientX;
        this.pointerY = e.clientY;
        if (Math.hypot(e.clientX - this.lastActivityX, e.clientY - this.lastActivityY) > 16) {
          this.lastActivityX = e.clientX;
          this.lastActivityY = e.clientY;
          this.noteUserActivity();
        }
      },
      { passive: true }
    );

    const cancelHoldVisual = () => {
      clearTimeout(this.holdTimer);
      this.holdTimer = null;
      this.dockEl?.classList.remove("mina-holding");
    };

    this.btnEl?.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (!this.beastMode) this.catchLuka();
      this.pointerDown = true;
      this.pointerStartX = e.clientX;
      this.pointerStartY = e.clientY;
      this.pointerDownAt = Date.now();
      this.moveUnlocked = false;
      this.rubbedDuringGesture = false;
      this.btnEl.setPointerCapture?.(e.pointerId);

      if (!this.beastMode) {
        this.dockEl?.classList.remove("mina-holding");
        void this.dockEl?.offsetWidth;
        this.dockEl?.classList.add("mina-holding");

        clearTimeout(this.holdTimer);
        this.holdTimer = setTimeout(() => {
          if (!this.pointerDown || this.rubbedDuringGesture || this.beastMode) return;
          this.moveUnlocked = true;
          this.dockEl?.classList.remove("mina-holding");
          this.setEmotion("grabbed", 0);
          this.speak("Picked up! Drag Luka anywhere on screen! 🐾", { duration: 2800, trackIgnore: false, forceWhileSleeping: this.isSleeping() });
        }, HOLD_TO_MOVE_MS);
      }
    });

    this.btnEl?.addEventListener("pointermove", (e) => {
      if (!this.pointerDown) return;
      if (!this.beastMode) this.catchLuka();

      if (this.moveUnlocked) {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const nx = Math.min(w - 72, Math.max(8, e.clientX - 33));
        const ny = Math.min(h - 82, Math.max(12, e.clientY - 33));
        this.facingFlip = nx < this.currentX ? -1 : 1;
        this.currentX = nx;
        this.currentY = ny;
        this.targetX = nx;
        this.targetY = ny;
        this.tiltDeg = 0;
        this.updatePositionTransform();
        return;
      }

      const dist = Math.hypot(e.clientX - this.pointerStartX, e.clientY - this.pointerStartY);
      if (dist >= 10) {
        cancelHoldVisual();
        const now = Date.now();
        if (!this.rubbedDuringGesture) {
          this.rubbedDuringGesture = true;
          this.lastPetBurstAt = now;
          this.petLuka({ quietBurst: false });
        } else if (now - this.lastPetBurstAt > 360) {
          this.lastPetBurstAt = now;
          this.petLuka({ quietBurst: !this.beastMode });
        }
      }
    });

    const finishPointer = (e) => {
      if (!this.pointerDown) return;
      this.pointerDown = false;
      cancelHoldVisual();

      if (this.beastMode) {
        if (!this.rubbedDuringGesture) this.petLuka();
        return;
      }

      this.catchLuka();

      const elapsed = Date.now() - this.pointerDownAt;
      const dist = Math.hypot(
        (e.clientX || this.pointerStartX) - this.pointerStartX,
        (e.clientY || this.pointerStartY) - this.pointerStartY
      );

      if (this.moveUnlocked) {
        this.moveUnlocked = false;
        this.setEmotion(this.isSleeping() ? "sleeping" : "friendly", 0);
        this.speak(
          this.isSleeping()
            ? "Zzz… cozy new spot to nap! 🌙"
            : "Comfy spot! Luka will chill right here for 10 seconds! 🐾",
          { duration: 3200, trackIgnore: false, forceWhileSleeping: this.isSleeping() }
        );
        return;
      }

      if (this.rubbedDuringGesture) return;

      const now = Date.now();
      const isDouble = now - this.lastTapMs <= DOUBLE_TAP_MS;
      const gesture = classifyLukaGesture({
        elapsedMs: elapsed,
        moveDistPx: dist,
        isSecondTapWithinWindow: isDouble,
      });

      if (gesture === "open-menu") {
        clearTimeout(this.singleTapHintTimer);
        this.lastTapMs = 0;
        this.toggleOpen();
      } else if (gesture === "catch-tap") {
        this.lastTapMs = now;
        clearTimeout(this.singleTapHintTimer);
        this.singleTapHintTimer = setTimeout(() => {
          if (this.open || this.pointerDown) return;
          // 1x Single Tap = Hit Luka! Reacts immediately even if sleeping, and escalates on continuous hits!
          this.hitLuka();
        }, DOUBLE_TAP_MS + 10);
      }
    };

    this.btnEl?.addEventListener("pointerup", finishPointer);
    this.btnEl?.addEventListener("pointercancel", () => {
      this.pointerDown = false;
      this.moveUnlocked = false;
      cancelHoldVisual();
    });

    this.btnEl?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (this.beastMode) {
          this.petLuka();
        } else {
          this.catchLuka();
          this.toggleOpen();
        }
      } else if (e.key.toLowerCase() === "p") {
        e.preventDefault();
        this.petLuka();
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this.open) this.setOpen(false);
    });
    document.addEventListener("click", (e) => {
      if (!this.open) return;
      if (this.host.contains(e.target)) return;
      this.setOpen(false);
    });

    window.addEventListener(
      "resize",
      () => {
        const w = window.innerWidth;
        const h = window.innerHeight;
        this.currentX = Math.min(w - 74, Math.max(8, this.currentX));
        this.currentY = Math.min(h - 90, Math.max(12, this.currentY));
        this.targetX = Math.min(w - 74, Math.max(8, this.targetX));
        this.targetY = Math.min(h - 90, Math.max(12, this.targetY));
        this.updatePositionTransform();
        if (this.beastMode) this.updateBeastScale();
        if (this.open) this.positionPopover();
      },
      { passive: true }
    );
  }

  /* ------------------------ Live Action Motion Helpers -------------------- */

  setSpeakingMotion(active) {
    this.isSpeakingVoice = Boolean(active);
    this.dockEl?.classList.toggle("luka-state-speaking", this.isSpeakingVoice);
  }

  setThinkingMotion(active) {
    this.dockEl?.classList.toggle("luka-state-thinking", Boolean(active));
  }

  triggerActingMotion() {
    if (!this.dockEl) return;
    this.dockEl.classList.remove("luka-state-acting");
    void this.dockEl.offsetWidth;
    this.dockEl.classList.add("luka-state-acting");
    this.celebrate();
    clearTimeout(this.actingAnimTimer);
    this.actingAnimTimer = setTimeout(() => {
      this.dockEl?.classList.remove("luka-state-acting");
    }, 950);
  }

  pushChatMessage(role, text, meta = {}) {
    const clean = String(text || "").trim();
    if (!clean) return;
    this.chatLog.push({ role, text: clean, ...meta });
    while (this.chatLog.length > 24) this.chatLog.shift();
  }

  /* ------------------------ APK Background Voice Handler ------------------ */

  async handleVoiceCommand() {
    if (!isNativeAndroidApk()) return;
    if (this.beastMode) {
      this.petLuka();
      return;
    }

    // Tap again while listening -> cleanly stop background mic!
    if (this.isListeningVoice) {
      await stopLukaVoiceListening();
      this.isListeningVoice = false;
      this.dockEl?.classList.remove("luka-listening", "luka-state-listening", "luka-heard-speech");
      this.hideSpeech();
      if (this.open) this.renderPopover();
      return;
    }

    this.catchLuka();
    this.isListeningVoice = true;
    this.dockEl?.classList.add("luka-listening", "luka-state-listening");
    if (this.open) this.renderPopover();
    const voiceLang = getVoiceInputLang();
    this.speak(
      voiceLang === "si-LK"
        ? "සිංහලෙන් කියන්න… ලූකා අහගෙන ඉන්නේ! 🐾🎤"
        : "Listening in English… speak to Luka! 🐾🎤",
      {
        duration: 12000,
        trackIgnore: false,
        forceWhileSleeping: true,
      }
    );

    // Background native listening using the user's Voice-Only EN / සිං choice (ZERO Google popup!)
    const heard = await listenLukaVoiceCommand({
      lang: voiceLang,
      commandMatcher: parseLocalVoiceOrTextCommand,
      onSpeechStart: () => {
        this.dockEl?.classList.add("luka-heard-speech");
      },
      onPartial: (partialText) => {
        if (!this.isListeningVoice) return;
        const txtEl = this.speechEl?.querySelector(".spirit-speech-text");
        if (txtEl) txtEl.textContent = `🎤 “${partialText}”`;
      },
      onVoiceLevel: (rms) => {
        if (!this.isListeningVoice || !this.dockEl) return;
        const scale = (1 + Math.min(0.24, Math.max(0, rms) * 0.022)).toFixed(3);
        this.dockEl.style.setProperty("--luka-rms-scale", scale);
      },
      onSpeechEnd: () => {
        this.dockEl?.classList.remove("luka-heard-speech");
        this.dockEl?.style.removeProperty("--luka-rms-scale");
      },
    });
    this.isListeningVoice = false;
    this.dockEl?.classList.remove("luka-listening", "luka-state-listening", "luka-heard-speech");

    if (!heard.ok) {
      this.speak(heard.error || "Didn't catch that — tap 🎤 and speak to Luka! 🐾", {
        duration: 4000,
        trackIgnore: false,
      });
      if (this.open) this.renderPopover();
      return;
    }

    if (this.isSleeping()) this.setSleepMode(false);
    this.setThinkingMotion(true);
    this.speak(`“${heard.transcript}” ✨`, { duration: 6000, trackIgnore: false });

    const res = await askLukaSmart(heard.transcript, this.store.state, this.store.ui, {
      store: this.store,
      spiritCtrl: this,
    });
    this.setThinkingMotion(false);
    this.chatReply = res;
    this.pushChatMessage("user", heard.transcript);
    this.pushChatMessage("luka", res.reply, {
      poweredBy: res.poweredBy,
      aiDiagnostic: res.aiDiagnostic || "",
      actions: res.actionsExecuted || (res.actionExecuted ? [res.actionExecuted] : []),
      englishTip: res.englishTip || null,
    });
    if (res.emotion) this.setEmotion(res.emotion, 4500);
    if (res.actionExecuted) this.triggerActingMotion();
    else this.celebrate();

    const spokenOut = res.spoken || res.reply;
    const bubbleText = res.englishTip?.native
      ? `${spokenOut} ✨ Try saying: "${res.englishTip.native}"`
      : spokenOut;
    this.speak(bubbleText, {
      decision: res.decision || null,
      duration: res.englishTip ? 9500 : 7500,
      trackIgnore: false,
      speakAloud: false,
    });
    if (spokenOut && isLukaVoiceOutputEnabled()) {
      setTimeout(() => {
        speakLukaCatVoice(spokenOut, {
          lang: res.lang,
          force: true,
          onStart: () => this.setSpeakingMotion(true),
          onEnd: () => this.setSpeakingMotion(false),
        }).then((ok) => {
          if (!ok) {
            const d = getLastVoiceDiagnostic();
            if (d.error) this.store.notifyToast(`Voice: ${d.error}`, { tone: "error" });
          }
        });
      }, 120);
    }
    if (this.open) {
      this.renderPopover();
      this.positionPopover();
    }
  }

  /* ------------------------ Live Store Reactions -------------------------- */

  captureSnapshot() {
    const s = this.store.state;
    const today = this.store.ui.today;
    const sum = getDaySummary(s, today, today);
    this.prevPage = this.store.ui.page;
    this.prevTasksDone = sum.completed;
    this.prevWater = sum.water;
    this.prevMood = sum.mood;
    this.prevTxCount = s.transactions.length;
    this.prevRoutineCount = s.routine.length;
    this.prevQuickTasksToday = (s.days?.[today]?.quickTasks || []).length;
    this.prevRemCount = (s.reminders || []).length;
    this.prevGoalCount = (s.goals || []).length;
  }

  reactToStoreChange() {
    if (this.beastMode) {
      this.captureSnapshot();
      return;
    }
    const s = this.store.state;
    const ui = this.store.ui;
    const sum = getDaySummary(s, ui.today, ui.today);

    // APK Hidden Assistant: proactively catch mistakes/anomalies (duplicates, past dates, huge spend!)
    if (isNativeAndroidApk() && !this.isSleeping()) {
      const issue = inspectUserActivityIssue(
        {
          quickTasksToday: this.prevQuickTasksToday,
          remCount: this.prevRemCount,
          goalCount: this.prevGoalCount,
          txCount: this.prevTxCount,
          routineCount: this.prevRoutineCount,
        },
        s,
        ui,
        getLastUserLanguage()
      );
      if (issue) {
        this.setEmotion(issue.emotion || "bothering", 5500);
        this.speak(issue.text, { duration: 7000, trackIgnore: false, speakAloud: true });
        // Reactive Mini-Figure Typing Motion: Luka perks up, tilts & taps paws whenever user types anywhere!
    document.addEventListener("input", (e) => {
      const tag = e.target?.tagName;
      if (tag !== "INPUT" && tag !== "TEXTAREA") return;
      if (this.beastMode || this.isSleeping()) return;
      this.dockEl?.classList.add("luka-state-typing");
      clearTimeout(this.typingAnimTimer);
      this.typingAnimTimer = setTimeout(() => {
        this.dockEl?.classList.remove("luka-state-typing");
      }, 1150);
    });

    this.captureSnapshot();
        return;
      }
    }

    if (this.prevPage && ui.page !== this.prevPage) {
      this.prevPage = ui.page;
      const lines = PAGE_LINES[ui.page];
      if (lines && !this.isSleeping() && !this.open && this.emotion !== "bothering") {
        this.setEmotion("giggle", 3000);
        this.speak(pickRandom(lines), { duration: 4800, trackIgnore: false });
      }
    }

    if (this.prevTasksDone >= 0 && sum.completed > this.prevTasksDone) {
      this.ignoredCount = 0;
      this.setEmotion("giggle", 4000);
      this.celebrate();
      if (sum.total > 0 && sum.percent === 100) {
        this.speak("100% DONE!! Unstoppable witch energy — Luka knew you'd never give up! 👑✨", {
          duration: 7000,
          trackIgnore: false,
        });
      } else {
        this.speak(pickRandom(TASK_CHEERS), { duration: 4800, trackIgnore: false });
      }
    }

    if (this.prevWater >= 0 && sum.water > this.prevWater) {
      this.ignoredCount = 0;
      this.setEmotion("giggle", 3000);
      this.celebrate();
      this.speak("Hydrated queen! Glowing skin + big brain energy! 💧✨", { duration: 4200, trackIgnore: false });
    }

    if (sum.mood && sum.mood !== this.prevMood) {
      this.ignoredCount = 0;
      if (/(Sad|Stressed|Tired)/.test(sum.mood)) {
        this.setEmotion("comfort", 7000);
        this.speak("Come here, bestie — stormy nights always pass and Luka's never leaving your side. 💜", {
          duration: 7500,
          trackIgnore: false,
        });
      } else {
        this.setEmotion("giggle", 4000);
        this.celebrate();
        this.speak("YES!! That main-character glow looks amazing on you! ✨", {
          duration: 4800,
          trackIgnore: false,
        });
      }
    }

    if (this.prevTxCount >= 0 && s.transactions.length > this.prevTxCount) {
      const latest = s.transactions[s.transactions.length - 1];
      if (latest?.type === "expense") {
        this.setEmotion("giggle", 3500);
        this.speak("Ooh, spending LKR? Luka's crystal ball saw that — still proud you tracked it! 😼💸", {
          duration: 5200,
          trackIgnore: false,
        });
      } else if (latest?.type === "income") {
        this.setEmotion("giggle", 4000);
        this.celebrate();
        this.speak("Gold coins incoming!! Rich-witch era officially unlocked! ✨", {
          duration: 5200,
          trackIgnore: false,
        });
      }
    }

    if (this.prevRoutineCount === 0 && s.routine.length > 0) {
      this.setEmotion("giggle", 4500);
      this.celebrate();
      this.speak("YES!! Your timetable is live — let's slay today's schedule! 🐾", {
        duration: 5800,
        trackIgnore: false,
      });
    }

    this.captureSnapshot();
  }

  /* --------------------------- Speech Bubble UI --------------------------- */

  speak(text, { decision = null, showPetCta = false, duration = 6000, trackIgnore = false, forceWhileSleeping = false, speakAloud = false, speechLang } = {}) {
    if (speakAloud && isNativeAndroidApk() && !this.isSleeping()) {
      speakLukaCatVoice(text, {
        lang: speechLang,
        onStart: () => this.setSpeakingMotion(true),
        onEnd: () => this.setSpeakingMotion(false),
      });
    }
    if (!this.speechEl || (this.isSleeping() && !forceWhileSleeping) || this.open) return;
    this.activeSpeechDecision = decision;
    this.speechVisible = true;
    this.speechInteracted = false;
    clearTimeout(this.speechTimer);

    const w = window.innerWidth || 1024;
    const onLeftHalf = this.currentX < w * 0.45;
    const nearTop = this.currentY < 160;
    this.speechEl.classList.toggle("align-left", onLeftHalf);
    this.speechEl.classList.toggle("align-right", !onLeftHalf);
    this.speechEl.classList.toggle("below-cat", nearTop);
    this.speechEl.classList.toggle(
      "bother-bubble",
      this.emotion === "bothering" || this.emotion === "hurt" || this.emotion === "crying" || this.emotion === "angry" || this.beastMode
    );

    const titleLabel = this.beastMode
      ? "🔥 WILD BEAST LUKA!!"
      : this.emotion === "angry"
        ? "😾 Luka is ANGRY!"
        : this.emotion === "crying"
          ? "😢 Luka is hurt!"
          : this.emotion === "hurt"
            ? "🥺 Luka got bonked!"
            : this.isSleeping()
              ? "💤 Luka (sleeping)"
              : this.emotion === "bothering"
                ? "😼 Luka wants pets!"
                : this.emotion === "purring"
                  ? "💜 Luka (purring)"
                  : "✦ Luka";

    this.speechEl.innerHTML = `
      <div class="spirit-speech-top">
        <span class="xs ${
          this.beastMode || this.emotion === "angry"
            ? "text-danger"
            : this.emotion === "bothering" || this.emotion === "hurt" || this.emotion === "crying"
              ? "text-warn"
              : "text-accent"
        }" style="font-weight:700">
          ${titleLabel}
        </span>
        <button type="button" class="spirit-speech-x" data-speech-dismiss aria-label="Dismiss Luka">×</button>
      </div>
      <div class="spirit-speech-text">${esc(text)}</div>
      ${
        showPetCta || this.emotion === "bothering" || this.emotion === "hurt" || this.emotion === "crying" || this.emotion === "angry" || this.beastMode || decision
          ? `<div class="actions" style="margin-top:7px;gap:6px">
              ${
                showPetCta || this.emotion === "bothering" || this.emotion === "hurt" || this.emotion === "crying" || this.emotion === "angry" || this.beastMode
                  ? `<button type="button" class="spirit-speech-cta pet-cta" data-speech-pet style="flex:1">🐾 ${
                      this.beastMode
                        ? `Calm (${this.beastPets}/${BEAST_PETS_TO_CALM})`
                        : this.emotion === "hurt" || this.emotion === "crying" || this.emotion === "angry"
                          ? "Say Sorry (Pet)"
                          : "Pet Luka"
                    }</button>`
                  : ""
              }
              ${
                decision && !this.beastMode
                  ? `<button type="button" class="spirit-speech-cta" data-speech-act style="flex:1">${esc(
                      decision.actionLabel
                    )} →</button>`
                  : ""
              }
            </div>`
          : ""
      }
    `;

    this.speechEl.classList.remove("hidden");
    this.speechEl.querySelector("[data-speech-dismiss]")?.addEventListener("click", (e) => {
      e.stopPropagation();
      this.speechInteracted = true;
      if (!this.beastMode) this.markTouched();
      this.hideSpeech();
      this.armIdleTimer(8000);
    });
    this.speechEl.querySelector("[data-speech-pet]")?.addEventListener("click", (e) => {
      e.stopPropagation();
      this.petLuka();
    });
    this.speechEl.querySelector("[data-speech-act]")?.addEventListener("click", (e) => {
      e.stopPropagation();
      this.speechInteracted = true;
      this.markTouched();
      this.ignoredCount = 0;
      const d = this.activeSpeechDecision;
      this.hideSpeech();
      if (d) this.executeDecision(d);
    });

    this.speechTimer = setTimeout(() => {
      const wasIgnored = trackIgnore && !this.speechInteracted;
      this.hideSpeech();
      if (wasIgnored) this.ignoredCount += 1;
      this.armIdleTimer(IDLE_TALK_MS);
    }, duration);
  }

  hideSpeech() {
    clearTimeout(this.speechTimer);
    this.speechVisible = false;
    this.speechEl?.classList.add("hidden");
  }

  celebrate() {
    if (!this.dockEl) return;
    this.dockEl.classList.remove("spirit-celebrate");
    void this.dockEl.offsetWidth;
    this.dockEl.classList.add("spirit-celebrate");
    clearTimeout(this.celebrateTimer);
    this.celebrateTimer = setTimeout(() => {
      this.dockEl?.classList.remove("spirit-celebrate");
    }, 750);
  }

  /* ------------------------ Familiar Menu Popover ------------------------- */

  toggleOpen() {
    this.setOpen(!this.open);
  }

  setOpen(next) {
    this.open = Boolean(next);
    this.btnEl?.setAttribute("aria-expanded", this.open ? "true" : "false");
    if (!this.popoverEl) return;
    if (this.open) {
      this.catchLuka();
      this.hideSpeech();
      this.ignoredCount = 0;
      if (!this.beastMode && !this.isSleeping()) this.setEmotion("friendly", 0);
      this.oracleResult = null;
      this.renderPopover();
      this.popoverEl.classList.remove("hidden");
      this.positionPopover();
    } else {
      this.popoverEl.classList.add("hidden");
      if (this.isSleeping()) this.setEmotion("sleeping", 0);
      else if (!this.beastMode) this.catchLuka();
      this.armIdleTimer(IDLE_TALK_MS);
    }
  }

  positionPopover() {
    if (!this.popoverEl) return;
    this.popoverEl.classList.toggle("luka-chat-fullscreen", Boolean(this.fullChatMode));
    if (this.fullChatMode) {
      this.popoverEl.style.width = "";
      this.popoverEl.style.left = "";
      this.popoverEl.style.top = "";
      return;
    }
    const w = window.innerWidth;
    const h = window.innerHeight;
    const panelW = Math.min(344, w - 20);
    const panelH = this.popoverEl.offsetHeight || 420;
    const isMobile = w <= 640;

    let left = isMobile ? (w - panelW) / 2 : this.currentX - panelW + 66;
    left = Math.max(10, Math.min(w - panelW - 10, left));

    let top = this.currentY - panelH - 10;
    if (top < 12) top = Math.min(h - panelH - 76, this.currentY + 72);
    top = Math.max(12, top);

    this.popoverEl.style.width = `${panelW}px`;
    this.popoverEl.style.left = `${left.toFixed(0)}px`;
    this.popoverEl.style.top = `${top.toFixed(0)}px`;
  }

  rollOracleDecision() {
    const today = this.store.ui.today;
    const sum = getDaySummary(this.store.state, today, today);
    const candidates = [
      ...sum.routineTasks.filter((t) => !t.done).map((t) => ({ label: t.task, kind: "Timetable" })),
      ...sum.quickTasks.filter((q) => !q.done).map((q) => ({ label: q.text, kind: "Quick task" })),
      ...(this.store.state.habits || [])
        .filter((h) => !h.completedDates?.includes(today))
        .map((h) => ({ label: h.name, kind: "Habit" })),
      ...sortGoals(this.store.state.goals || [], today)
        .filter((g) => !g.completed)
        .slice(0, 3)
        .map((g) => ({ label: g.title, kind: "Goal" })),
    ];

    this.oracleResult = candidates.length
      ? pickRandom(candidates)
      : { label: "Take a cute 10-minute break — you earned it! 💜", kind: "Luka's pick" };
    this.setEmotion("giggle", 3000);
    this.celebrate();
    this.renderPopover();
    this.positionPopover();
  }

  executeDecision(decision) {
    this.setOpen(false);
    if (decision.actionType === "open-timetable") {
      this.store.openTimetableBuilder();
      setTimeout(() => {
        document.getElementById("timetableEditorCard")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    } else if (decision.actionType === "bring-carryover") {
      this.store.bringCarryoverTasksToToday();
    } else if (decision.actionType === "add-water") {
      const cur = getDaySummary(this.store.state, this.store.ui.today, this.store.ui.today).water;
      this.store.setWaterCount(cur + 1, this.store.ui.today);
      this.store.notifyToast("Hydration +1 glass ✓");
    } else if (decision.actionType === "focus-home") {
      this.store.navigate("Home");
      setTimeout(() => {
        document.getElementById("toggleFocusEditBtn")?.click();
      }, 80);
    } else if (decision.actionType === "scroll-checklist") {
      this.store.navigate("Home");
      setTimeout(() => {
        document.getElementById("dailyChecklistCard")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 80);
    } else {
      this.store.navigate(decision.target || "Home");
    }
  }

  renderPopover() {
    if (!this.popoverEl) return;
    const decision = decideNextAction(this.store.state, this.store.ui);
    const affection = this.store.state.profile?.mina?.affection || 3;
    const sleeping = this.isSleeping();

    const isApk = isNativeAndroidApk();
    const activeAiInfo = isApk ? getActiveAiProviderInfo() : null;
    const voiceLang = isApk ? getVoiceInputLang() : "en-US";
    const coach = isApk ? getEnglishCoachProfile() : null;
    const coachRank = coach ? computeEnglishCoachRank(coach.xp) : null;
    const visibleMessages = this.fullChatMode ? this.chatLog.slice(-20) : this.chatLog.slice(-6);

    const STARTER_PROMPTS = [
      { label: "⏰ Make Timetable", text: "Make a balanced daily study timetable for me" },
      { label: "🔥 Add Habit & Goal", text: "Add a daily habit Read 15 mins and add a goal Learn English fluently" },
      { label: "💸 Log Expense", text: "Log 650 LKR expense for lunch and show my Money page" },
      { label: "🎓 Spoken English", text: "Teach me a cool modern spoken English phrase I can use today" },
      { label: "💬 Just Chat!", text: "Hey Luka! Tell me something fun or give me life advice today" },
    ];

    this.popoverEl.innerHTML = `
      <div class="spirit-panel-head">
        <div class="actions" style="gap:6px">
          ${icon("Sparkle", 15)}
          <strong>Luka AI</strong>
          ${
            isLukaNvidiaAiReady() && activeAiInfo
              ? `<span class="badge badge-ok" title="${esc(activeAiInfo.name)} · ${esc(activeAiInfo.primaryModel)}">${esc(
                  activeAiInfo.shortBadge
                )}</span>`
              : ""
          }
          ${coachRank ? `<span class="badge" title="Spoken English Fluency Rank">${esc(coachRank.title)}</span>` : `<span class="badge tabular" title="Luka's affection">♥ ${affection}</span>`}
        </div>
        <div class="actions" style="gap:4px">
          ${
            isApk
              ? `<button type="button" class="btn small ghost" data-voice-out-toggle title="Toggle Luka Alvin chipmunk voice">${isLukaVoiceOutputEnabled() ? "🔊" : "🔇"}</button>
                 <button type="button" class="btn small ghost" data-chat-expand title="${this.fullChatMode ? "Compact view" : "Expand full chat"}">${this.fullChatMode ? "⤡" : "⤢"}</button>
                 <button type="button" class="btn small ghost" data-chat-clear title="Start new chat">↺</button>`
              : ""
          }
          <button type="button" class="btn small" data-spirit-pet>🐾</button>
          <button type="button" class="btn small ghost" data-spirit-mute>${sleeping ? "☀️" : "🌙"}</button>
          <button type="button" class="btn small ghost" data-spirit-close aria-label="Close Luka menu">${icon("Close", 14)}</button>
        </div>
      </div>

      ${
        !this.fullChatMode
          ? `<div class="xs muted" style="margin-bottom:8px">
              ${
                isApk
                  ? "Ask anything OR control anything in MY 2027 · Auto EN / Singlish / සිංහල"
                  : "Rub Luka to pet · Hold 1s &amp; drag to move · Double-tap for menu · Ignore 1m = Wild Beast!"
              }
            </div>`
          : ""
      }

      ${
        isApk
          ? `<div class="actions" style="margin-bottom:8px;gap:6px">
              <button type="button" class="btn small primary" data-spirit-voice style="flex:1">
                ${this.isListeningVoice ? "⏹ Listening… tap to stop" : `🎤 Talk (${voiceLang === "si-LK" ? "සිංහල" : "English"})`}
              </button>
              <button type="button" class="btn small" data-voice-lang-toggle title="Voice recognition language only (text chat stays auto-detect!)">
                ${voiceLang === "si-LK" ? "🎤 සිං" : "🎤 EN"}
              </button>
            </div>`
          : ""
      }

      <div class="luka-live-chat ${this.fullChatMode ? "luka-live-chat-tall" : ""}" id="lukaLiveChat">
        ${
          visibleMessages.length === 0
            ? `<div class="luka-chat-welcome">
                <div class="xs text-accent" style="font-weight:700;margin-bottom:4px">✦ Hey! I'm Luka — talk to me like ChatGPT / Gemini!</div>
                <div class="xs muted" style="margin-bottom:8px">Ask me any life, study, or coding question — OR tell me to create, edit, or open anything in your app!</div>
                <div class="luka-starter-grid">
                  ${STARTER_PROMPTS.map(
                    (p) => `<button type="button" class="quick-chip" data-starter-prompt="${esc(p.text)}">${esc(p.label)}</button>`
                  ).join("")}
                </div>
              </div>`
            : visibleMessages
                .map(
                  (m, idx) => `
                  <div class="luka-msg ${m.role === "user" ? "luka-msg-user" : "luka-msg-ai"}">
                    ${
                      m.role === "luka"
                        ? `<div class="row" style="gap:6px;margin-bottom:3px">
                            <span class="xs text-accent" style="font-weight:700">✦ Luka</span>
                            <div class="actions" style="gap:4px">
                              ${
                                m.actions?.length
                                  ? `<span class="xs text-ok" style="font-weight:700">✓ ${esc(m.actions.map((a) => a.replace(/_/g, " ")).join(" · "))}</span>`
                                  : m.poweredBy === "nvidia-ai"
                                    ? `<span class="xs text-ok" style="font-weight:700">AI</span>`
                                    : m.aiDiagnostic
                                      ? `<span class="xs text-warn" style="font-weight:700" title="${esc(m.aiDiagnostic)}">Local</span>`
                                      : ""
                              }
                              ${
                                isApk
                                  ? `<button type="button" class="luka-msg-play" data-play-msg="${idx}" aria-label="Read aloud" title="Hear Luka say this">🔊</button>`
                                  : ""
                              }
                            </div>
                          </div>`
                        : ""
                    }
                    <div class="xs luka-msg-body">${renderChatMarkdown(m.text)}</div>
                    ${
                      m.role === "luka" && m.aiDiagnostic
                        ? `<div class="xs text-warn" style="margin-top:4px;opacity:0.9">⚠ ${esc(m.aiDiagnostic)}</div>`
                        : ""
                    }
                  </div>`
                )
                .join("")
        }
        ${
          this.chatThinking
            ? `<div class="luka-msg luka-msg-ai luka-typing-msg">
                <span class="xs text-accent" style="font-weight:700">✦ Luka is thinking</span>
                <span class="luka-typing-dots"><i></i><i></i><i></i></span>
              </div>`
            : ""
        }
      </div>

      ${
        !this.chatThinking && this.chatReply?.englishTip?.native
          ? `<div class="luka-en-tip-box" style="margin-bottom:8px">
              <div class="xs text-warn" style="font-weight:700">🎓 Smooth English Glow-Up</div>
              <div class="xs" style="margin-top:2px;font-weight:700;color:var(--text-primary)">“${esc(this.chatReply.englishTip.native)}”</div>
              ${this.chatReply.englishTip.why ? `<div class="xs muted" style="margin-top:2px">${esc(this.chatReply.englishTip.why)}</div>` : ""}
              ${
                isApk
                  ? `<div class="actions" style="margin-top:6px;gap:6px">
                      <button type="button" class="btn small" data-coach-speak-tip style="flex:1">🔊 Hear &amp; Shadow</button>
                      <button type="button" class="btn small primary" data-coach-echo-tip style="flex:1">🎤 Say It Back</button>
                    </div>`
                  : ""
              }
            </div>`
          : ""
      }

      <form id="askLukaForm" class="actions" style="margin-bottom:${this.fullChatMode ? "2px" : "10px"};gap:6px">
        <input id="askLukaInput" class="field" style="flex:1;min-height:38px;padding:7px 11px" placeholder="${
          isApk
            ? "Ask anything or tell Luka what to do…"
            : "Ask Luka anything (plan, mood, budget, advice)…"
        }" maxlength="500" ${this.chatThinking ? "disabled" : ""}>
        <button type="submit" class="btn small primary" ${this.chatThinking ? "disabled" : ""}>${this.chatThinking ? "…" : "Send"}</button>
      </form>

      ${
        !this.fullChatMode
          ? `<div class="spirit-rec-box">
              <div class="xs text-accent" style="font-weight:700;text-transform:uppercase;letter-spacing:0.07em">Next Smart Move</div>
              <div class="small" style="font-weight:700;margin:4px 0">${esc(decision.title)}</div>
              <div class="actions" style="margin-top:8px">
                <button type="button" class="btn small primary" data-spirit-act style="flex:1">${esc(decision.actionLabel)}</button>
                <button type="button" class="btn small" data-spirit-oracle>Decide</button>
              </div>
            </div>

            ${
              this.oracleResult
                ? `<div class="inner-tile" style="margin-top:8px;border-color:var(--status-warn)">
                    <div class="xs text-warn" style="font-weight:700">✦ Luka's Pick (${esc(this.oracleResult.kind)})</div>
                    <div class="xs" style="font-weight:600;margin-top:2px">${esc(this.oracleResult.label)}</div>
                  </div>`
                : ""
            }

            <div class="spirit-shortcuts" style="margin-top:10px">
              <button type="button" class="quick-chip" data-spirit-timetable>✦ Timetable</button>
              <button type="button" class="quick-chip" data-spirit-go="Habits">Habits</button>
              <button type="button" class="quick-chip" data-spirit-go="Goals">Goals</button>
              <button type="button" class="quick-chip" data-spirit-go="Money">Money</button>
              <button type="button" class="quick-chip" data-spirit-beast>🔥 Test Beast</button>
            </div>`
          : ""
      }
    `;

    decorateSpookyBranches(this.popoverEl);

    this.popoverEl.querySelector("[data-spirit-close]")?.addEventListener("click", () => {
      this.fullChatMode = false;
      this.setOpen(false);
    });
    this.popoverEl.querySelector("[data-voice-out-toggle]")?.addEventListener("click", () => {
      const next = !isLukaVoiceOutputEnabled();
      setLukaVoiceOutputEnabled(next);
      if (!next) stopLukaCatVoice();
      this.renderPopover();
    });
    this.popoverEl.querySelector("[data-chat-expand]")?.addEventListener("click", () => {
      this.fullChatMode = !this.fullChatMode;
      this.renderPopover();
      this.positionPopover();
      const logEl = this.popoverEl.querySelector("#lukaLiveChat");
      if (logEl) logEl.scrollTop = logEl.scrollHeight;
    });
    this.popoverEl.querySelector("[data-chat-clear]")?.addEventListener("click", () => {
      clearLukaAiHistory();
      this.chatLog = [];
      this.chatReply = null;
      this.renderPopover();
      this.positionPopover();
    });
    this.popoverEl.querySelectorAll("[data-play-msg]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const msg = visibleMessages[Number(btn.dataset.playMsg)];
        if (msg?.text) {
          speakLukaCatVoice(msg.text, {
            force: true,
            onStart: () => this.setSpeakingMotion(true),
            onEnd: () => this.setSpeakingMotion(false),
          });
        }
      });
    });
    this.popoverEl.querySelectorAll("[data-starter-prompt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const inp = this.popoverEl.querySelector("#askLukaInput");
        if (inp) {
          inp.value = btn.dataset.starterPrompt || "";
          this.popoverEl.querySelector("#askLukaForm")?.requestSubmit?.();
        }
      });
    });
    this.popoverEl.querySelector("[data-spirit-pet]")?.addEventListener("click", () => {
      this.setOpen(false);
      this.petLuka();
    });
    this.popoverEl.querySelector("[data-spirit-mute]")?.addEventListener("click", () => {
      const next = !this.isSleeping();
      if (next) stopLukaCatVoice();
      this.setSleepMode(next);
      this.setOpen(false);
    });
    this.popoverEl.querySelector("[data-spirit-voice]")?.addEventListener("click", () => {
      if (!this.isListeningVoice) this.setOpen(false);
      this.handleVoiceCommand();
    });
    this.popoverEl.querySelector("[data-voice-lang-toggle]")?.addEventListener("click", () => {
      const next = getVoiceInputLang() === "si-LK" ? "en-US" : "si-LK";
      setVoiceInputLang(next);
      this.renderPopover();
    });
    this.popoverEl.querySelector("[data-coach-speak-tip]")?.addEventListener("click", () => {
      const phrase = this.chatReply?.englishTip?.drill || this.chatReply?.englishTip?.native;
      if (phrase) {
        speakLukaCatVoice(phrase, {
          lang: "en-US",
          force: true,
          onStart: () => this.setSpeakingMotion(true),
          onEnd: () => this.setSpeakingMotion(false),
        });
      }
    });
    this.popoverEl.querySelector("[data-coach-echo-tip]")?.addEventListener("click", () => {
      setVoiceInputLang("en-US");
      this.setOpen(false);
      this.handleVoiceCommand();
    });
    this.popoverEl.querySelector("#askLukaForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (this.chatThinking) return;
      const inp = this.popoverEl.querySelector("#askLukaInput");
      const q = (inp?.value || "").trim();
      if (!q) return;
      this.pushChatMessage("user", q);
      if (isNativeAndroidApk()) {
        this.chatThinking = true;
        this.setThinkingMotion(true);
        this.renderPopover();
        this.positionPopover();
        this.chatReply = await askLukaSmart(q, this.store.state, this.store.ui, {
          store: this.store,
          spiritCtrl: this,
        });
        this.chatThinking = false;
        this.setThinkingMotion(false);
        this.pushChatMessage("luka", this.chatReply?.reply, {
          poweredBy: this.chatReply?.poweredBy,
          aiDiagnostic: this.chatReply?.aiDiagnostic || "",
          actions: this.chatReply?.actionsExecuted || (this.chatReply?.actionExecuted ? [this.chatReply.actionExecuted] : []),
          englishTip: this.chatReply?.englishTip || null,
        });
        if (this.isSleeping()) this.setSleepMode(false);
        if (this.chatReply?.actionExecuted) this.triggerActingMotion();
        const textToSpeak = this.chatReply?.spoken || this.chatReply?.reply;
        if (textToSpeak && isLukaVoiceOutputEnabled()) {
          speakLukaCatVoice(textToSpeak, {
            lang: this.chatReply.lang,
            force: true,
            onStart: () => this.setSpeakingMotion(true),
            onEnd: () => this.setSpeakingMotion(false),
          }).then((ok) => {
            if (!ok) {
              const d = getLastVoiceDiagnostic();
              if (d.error) this.store.notifyToast(`Voice: ${d.error}`, { tone: "error" });
            }
          });
        }
      } else {
        this.chatReply = askLukaBrain(q, this.store.state, this.store.ui);
        this.pushChatMessage("luka", this.chatReply?.reply);
      }
      this.setEmotion(this.chatReply?.emotion || "giggle", 3000);
      this.celebrate();
      this.renderPopover();
      this.positionPopover();
      const logEl = this.popoverEl.querySelector("#lukaLiveChat");
      if (logEl) logEl.scrollTop = logEl.scrollHeight;
    });
    this.popoverEl.querySelector("[data-reply-act]")?.addEventListener("click", () => {
      if (this.chatReply?.decision) this.executeDecision(this.chatReply.decision);
    });
    this.popoverEl.querySelector("[data-spirit-act]")?.addEventListener("click", () => {
      this.executeDecision(decision);
    });
    this.popoverEl.querySelector("[data-spirit-oracle]")?.addEventListener("click", () => {
      this.rollOracleDecision();
    });
    this.popoverEl.querySelector("[data-spirit-timetable]")?.addEventListener("click", () => {
      this.setOpen(false);
      this.store.openTimetableBuilder();
      setTimeout(() => {
        document.getElementById("timetableEditorCard")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    });
    this.popoverEl.querySelector("[data-spirit-beast]")?.addEventListener("click", () => {
      this.setOpen(false);
      this.enterBeastMode();
    });
    this.popoverEl.querySelectorAll("[data-spirit-go]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.setOpen(false);
        this.store.navigate(btn.dataset.spiritGo);
      });
    });
  }
}
