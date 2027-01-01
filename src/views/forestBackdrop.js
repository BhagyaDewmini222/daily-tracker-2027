/**
 * GPU-Composited Enchanted Witch Forest Motion Background Engine.
 * - Replaces the old static dot grid with a 3-layer nocturnal witch forest silhouette
 *   (haunted pines, gnarled witch-trees, drifting purple mist) + adaptive Canvas fireflies.
 * - Mobile-optimized: capped DPR (<= 1.5), viewport-scaled particle count, auto-pauses
 *   when tab is hidden, under `prefers-reduced-motion: reduce`, or when user pauses motion.
 */

const FIREFLY_COLORS = [
  { r: 192, g: 132, b: 252 }, // luminous amethyst
  { r: 232, g: 121, b: 249 }, // arcane orchid
  { r: 251, g: 191, b: 36 },  // witch-cat amber gold
  { r: 147, g: 51, b: 234 },  // evil purple
];

function renderForestSvgLayers() {
  return `
    <div class="forest-sky" aria-hidden="true"></div>
    <div class="forest-aura forest-aura-1" aria-hidden="true"></div>
    <div class="forest-aura forest-aura-2" aria-hidden="true"></div>

    <!-- Layer 1: Distant Haunted Pine Ridge -->
    <svg class="forest-layer forest-back" viewBox="0 0 1440 320" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path fill="#140929" fill-opacity="0.72" d="M0,320 L0,210 L26,176 L44,205 L72,148 L96,198 L122,162 L148,204 L182,132 L212,192 L238,166 L264,208 L302,140 L334,195 L368,155 L398,202 L434,126 L468,188 L496,162 L528,206 L562,144 L594,196 L628,158 L660,204 L698,128 L732,192 L764,160 L796,208 L834,136 L866,194 L902,152 L934,202 L972,122 L1006,190 L1038,158 L1072,206 L1110,142 L1144,196 L1176,154 L1212,204 L1250,130 L1284,192 L1318,156 L1352,202 L1390,144 L1420,196 L1440,174 L1440,320 Z"/>
    </svg>

    <!-- Drifting Amethyst Forest Mist -->
    <div class="forest-mist forest-mist-1" aria-hidden="true"></div>

    <!-- Layer 2: Mid-ground Gnarled Witch Trees & Twisted Branches -->
    <svg class="forest-layer forest-mid" viewBox="0 0 1440 340" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path fill="#0d061c" fill-opacity="0.86" d="M0,340 L0,235 C38,224 58,195 72,154 C60,152 44,158 34,164 C52,142 74,138 86,120 C76,104 60,96 42,96 C66,86 88,92 100,112 C112,92 132,78 156,74 C138,90 124,104 118,122 C136,122 154,130 166,144 C146,142 126,144 112,156 C108,186 122,220 156,238 L210,248 L244,180 L268,236 L306,158 L338,232 L374,244 C408,226 426,192 436,144 C420,142 402,150 392,158 C410,136 432,128 448,112 C438,94 422,82 404,78 C430,72 452,82 464,104 C478,84 502,72 528,72 C506,86 490,102 482,120 C504,122 522,134 534,150 C512,144 492,146 476,158 C474,192 492,226 530,244 L610,254 L646,186 L678,242 L722,166 L758,244 L832,248 C866,228 886,194 898,148 C880,146 864,154 852,162 C870,138 892,130 908,114 C898,96 882,84 864,80 C890,74 912,84 924,106 C938,86 962,74 988,74 C966,88 950,104 942,122 C964,124 982,136 994,152 C972,146 952,148 936,160 C934,194 952,228 990,246 L1082,254 L1118,182 L1150,238 L1194,156 L1232,238 L1288,244 C1318,224 1338,194 1352,150 C1336,148 1318,156 1308,164 C1326,140 1348,132 1364,116 C1356,98 1340,86 1322,82 C1348,76 1370,86 1382,108 C1396,88 1418,78 1440,76 L1440,340 Z"/>
    </svg>

    <div class="forest-mist forest-mist-2" aria-hidden="true"></div>

    <!-- Layer 3: Foreground Silhouette Canopy & Ferns -->
    <svg class="forest-layer forest-front" viewBox="0 0 1440 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <path fill="#07040e" fill-opacity="0.94" d="M0,220 L0,132 L24,104 L42,138 L66,88 L92,146 L130,158 L166,118 L192,156 L246,168 L286,124 L318,164 L380,174 L422,122 L456,168 L528,176 L576,128 L612,170 L692,178 L742,122 L782,172 L862,178 L912,130 L948,172 L1030,176 L1080,118 L1116,168 L1198,174 L1248,124 L1286,166 L1352,154 L1388,96 L1418,142 L1440,122 L1440,220 Z"/>
    </svg>

    <canvas class="forest-canvas" id="forestCanvas" aria-hidden="true"></canvas>
  `;
}

export class WitchForestBackdrop {
  constructor(containerEl) {
    this.container = containerEl;
    this.canvas = null;
    this.ctx = null;
    this.particles = [];
    this.rafId = null;
    this.running = false;
    this.userEnabled = true;
    this.reducedMotion = false;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.lastTs = 0;
    this.resizeTimer = null;

    this.boundLoop = (ts) => this.loop(ts);
    this.boundResize = () => {
      clearTimeout(this.resizeTimer);
      this.resizeTimer = setTimeout(() => this.resize(), 120);
    };
    this.boundVisibility = () => this.syncPlayState();
  }

  mount(userEnabled = true) {
    if (!this.container) return;
    this.userEnabled = Boolean(userEnabled);
    this.container.innerHTML = renderForestSvgLayers();
    this.canvas = this.container.querySelector("#forestCanvas");
    this.ctx = this.canvas ? this.canvas.getContext("2d", { alpha: true }) : null;

    if (typeof window !== "undefined" && window.matchMedia) {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      this.reducedMotion = mq.matches;
      mq.addEventListener?.("change", (e) => {
        this.reducedMotion = e.matches;
        this.syncPlayState();
      });
    }

    if (typeof window !== "undefined") {
      window.addEventListener("resize", this.boundResize, { passive: true });
    }
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", this.boundVisibility);
    }

    this.resize();
    this.syncPlayState();
  }

  setEnabled(enabled) {
    this.userEnabled = Boolean(enabled);
    this.syncPlayState();
  }

  shouldAnimate() {
    if (!this.userEnabled || this.reducedMotion) return false;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return false;
    return true;
  }

  syncPlayState() {
    const animate = this.shouldAnimate();
    this.container?.classList.toggle("forest-paused", !animate);

    if (animate && !this.running) {
      this.running = true;
      this.lastTs = 0;
      this.rafId = requestAnimationFrame(this.boundLoop);
    } else if (!animate && this.running) {
      this.running = false;
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.rafId = null;
      this.drawStaticFrame();
    } else if (!animate) {
      this.drawStaticFrame();
    }
  }

  resize() {
    if (!this.canvas || !this.ctx || typeof window === "undefined") return;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.max(1, Math.floor(this.width * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(this.height * this.dpr));
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const targetCount = this.width < 640 ? 16 : this.width < 1100 ? 24 : 36;
    this.seedParticles(targetCount);
    if (!this.running) this.drawStaticFrame();
  }

  seedParticles(count) {
    this.particles = Array.from({ length: count }, () => this.makeParticle(true));
  }

  makeParticle(randomY = false) {
    const palette = FIREFLY_COLORS[Math.floor(Math.random() * FIREFLY_COLORS.length)];
    return {
      x: Math.random() * (this.width || 1200),
      y: randomY ? Math.random() * (this.height || 800) : (this.height || 800) + 12,
      r: 1.2 + Math.random() * 2.2,
      vy: 6 + Math.random() * 14, // gentle upward drift (px/s)
      vxAmp: 8 + Math.random() * 16,
      phase: Math.random() * Math.PI * 2,
      freq: 0.4 + Math.random() * 0.7,
      pulsePhase: Math.random() * Math.PI * 2,
      pulseSpeed: 1.0 + Math.random() * 1.4,
      color: palette,
    };
  }

  drawParticle(p, timeSec) {
    const alpha = 0.22 + 0.48 * (0.5 + 0.5 * Math.sin(timeSec * p.pulseSpeed + p.pulsePhase));
    const { r, g, b } = p.color;

    // Soft outer halo
    const glowR = p.r * 4.2;
    const grad = this.ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowR);
    grad.addColorStop(0, `rgba(${r},${g},${b},${alpha.toFixed(3)})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    this.ctx.fillStyle = grad;
    this.ctx.beginPath();
    this.ctx.arc(p.x, p.y, glowR, 0, Math.PI * 2);
    this.ctx.fill();

    // Bright core spore
    this.ctx.fillStyle = `rgba(255,250,255,${Math.min(0.95, alpha + 0.25).toFixed(3)})`;
    this.ctx.beginPath();
    this.ctx.arc(p.x, p.y, p.r * 0.55, 0, Math.PI * 2);
    this.ctx.fill();
  }

  drawStaticFrame() {
    if (!this.ctx) return;
    this.ctx.clearRect(0, 0, this.width, this.height);
    for (const p of this.particles) {
      this.drawParticle(p, 1.2);
    }
  }

  loop(ts) {
    if (!this.running || !this.ctx) return;
    const dt = this.lastTs ? Math.min(0.05, (ts - this.lastTs) / 1000) : 0.016;
    this.lastTs = ts;
    const timeSec = ts / 1000;

    this.ctx.clearRect(0, 0, this.width, this.height);

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.y -= p.vy * dt;
      p.x += Math.sin(timeSec * p.freq + p.phase) * p.vxAmp * dt;

      if (p.y < -18) {
        this.particles[i] = this.makeParticle(false);
        continue;
      }
      if (p.x < -18) p.x = this.width + 12;
      if (p.x > this.width + 18) p.x = -12;

      this.drawParticle(p, timeSec);
    }

    this.rafId = requestAnimationFrame(this.boundLoop);
  }
}
