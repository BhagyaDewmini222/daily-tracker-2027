/**
 * Unified 1.5px stroke monochrome SVG icon set + Original Witch's Black Cat Familiar SVG rig.
 * All UI icons inherit `currentColor` for crisp state transitions and accessibility.
 */

const ICON_PATHS = {
  Home: `<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5"/><path d="M9.5 21v-6.5h5V21"/>`,
  Calendar: `<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 9.5h18"/>`,
  Progress: `<path d="M4 20h16"/><rect x="6" y="11" width="3" height="6" rx="1"/><rect x="10.5" y="7" width="3" height="10" rx="1"/><rect x="15" y="4" width="3" height="13" rx="1"/>`,
  Habits: `<circle cx="12" cy="12" r="8.5"/><path d="m8.8 12.2 2.2 2.2 4.4-4.6"/>`,
  Goals: `<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/>`,
  Reminders: `<path d="M18 9a6 6 0 1 0-12 0c0 6-2.5 7.5-2.5 7.5h17S18 15 18 9Z"/><path d="M10.2 20a2 2 0 0 0 3.6 0"/>`,
  Journal: `<path d="M5 4.5h11.5A2.5 2.5 0 0 1 19 7v12.5a1 1 0 0 1-1 1H6.5A2.5 2.5 0 0 1 4 18V5.5a1 1 0 0 1 1-1Z"/><path d="M8 9h7M8 13h5"/>`,
  Mood: `<path d="M12 20.2s-7.5-4.7-7.5-10.2A4.5 4.5 0 0 1 12 6.8 4.5 4.5 0 0 1 19.5 10c0 5.5-7.5 10.2-7.5 10.2Z"/>`,
  Money: `<rect x="3" y="6" width="18" height="12.5" rx="2.5"/><path d="M15.5 12.25h.01"/><circle cx="12" cy="12.25" r="2.5"/>`,
  Profile: `<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 0 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.2a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 0 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.2a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3h.1a1.6 1.6 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.2a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 0 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.2a1.6 1.6 0 0 0-1.4 1Z"/>`,
  Check: `<path d="M5 12.5 9.8 17 19 7.5"/>`,
  CheckBox: `<rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8.5 12.3 2.4 2.4 4.8-5"/>`,
  Sparkle: `<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m18.5 15.5.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z"/>`,
  Water: `<path d="M12 3.5C12 3.5 6 10.2 6 14.3a6 6 0 0 0 12 0C18 10.2 12 3.5 12 3.5Z"/>`,
  Camera: `<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.4-2h4.2l1.4 2h2A2.5 2.5 0 0 1 20 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5v-9Z"/><circle cx="12" cy="13" r="3.2"/>`,
  Lock: `<rect x="5" y="10.5" width="14" height="9.5" rx="2.5"/><path d="M8.5 10.5V7.8a3.5 3.5 0 0 1 7 0v2.7"/>`,
  Menu: `<path d="M4 7h16M4 12h16M4 17h16"/>`,
  Plus: `<path d="M12 5v14M5 12h14"/>`,
  Back: `<path d="m14.5 6.5-5.5 5.5 5.5 5.5"/>`,
  ChevronRight: `<path d="m9.5 6.5 5.5 5.5-5.5 5.5"/>`,
  Close: `<path d="M6 6l12 12M18 6 6 18"/>`,
  Flame: `<path d="M12 3.5c2 3 5.5 5.2 5.5 9.8a5.5 5.5 0 1 1-11 0c0-2.1 1-4.1 2.2-5.4.1 1.6 1 2.6 2 2.8-.6-2.4.1-5.1 1.3-7.2Z"/>`,
  Moon: `<path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10Z"/>`,
  Cloud: `<path d="M7.5 18.5h9.2a3.8 3.8 0 0 0 .5-7.6A5.5 5.5 0 0 0 6.5 9.7 4.4 4.4 0 0 0 7.5 18.5Z"/>`,
  Clock: `<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>`,
  Trash: `<path d="M4.5 7h15M9.5 7V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2M7 7l.8 12a1.5 1.5 0 0 0 1.5 1.4h5.4a1.5 1.5 0 0 0 1.5-1.4L17 7"/>`,
  Edit: `<path d="M15.5 5.5 18.5 8.5 8.5 18.5H5.5v-3l10-10Z"/>`,
  Download: `<path d="M12 4v11m0 0-4-4m4 4 4-4"/><path d="M5 19h14"/>`,
  Sun: `<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>`,
  More: `<circle cx="6" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.5" fill="currentColor" stroke="none"/>`,
};

export function icon(name, size = 18, cls = "") {
  const path = ICON_PATHS[name] || ICON_PATHS.Sparkle;
  return `<svg class="ico ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
}

/**
 * Brand Mark (40px witch's black cat medallion in top-left of sidebar).
 */
export function renderCatBrandMark() {
  return `
    <svg class="brand-emblem" width="40" height="40" viewBox="0 0 64 64" role="img" aria-label="MY 2027 Black Cat Familiar emblem">
      <defs>
        <radialGradient id="catBrandBg" cx="50%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#6d28d9"/>
          <stop offset="100%" stop-color="#1b0b33"/>
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill="url(#catBrandBg)" stroke="#a855f7" stroke-opacity="0.55" stroke-width="1.5"/>
      <path d="M20 46c0-9 3.6-14 3.6-20l-2-9.5 8.2 6.5a14 14 0 0 1 4.4 0l8.2-6.5-2 9.5c0 6 3.6 11 3.6 20 0 4.5-5.2 7.2-12 7.2S20 50.5 20 46Z" fill="#090611" stroke="#d8b4fe" stroke-opacity="0.7" stroke-width="1.2" stroke-linejoin="round"/>
      <ellipse cx="27" cy="31.5" rx="2.7" ry="2.2" fill="#fbbf24"/>
      <ellipse cx="37" cy="31.5" rx="2.7" ry="2.2" fill="#fbbf24"/>
      <rect x="26.6" y="30" width="0.9" height="3" rx="0.45" fill="#090611"/>
      <rect x="36.6" y="30" width="0.9" height="3" rx="0.45" fill="#090611"/>
      <path d="M32 39.2a2.1 2.1 0 1 0 1.8 3.2 1.6 1.6 0 1 1-1.8-3.2Z" fill="#e879f9"/>
    </svg>
  `;
}

/**
 * Compact Familiar Avatar (for sidebar profile card & hero XP bar).
 */
export function renderCatAvatar(size = 38) {
  return `
    <svg class="cat-avatar" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id="catAvBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#3b1566"/>
          <stop offset="100%" stop-color="#140924"/>
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="22.5" fill="url(#catAvBg)" stroke="#7c3aed" stroke-opacity="0.7" stroke-width="1.5"/>
      <!-- Witch hat brim + pointed tip -->
      <path d="M12 18.5c7 2 17 2 24 0-3-1.4-6-2.2-12-2.2s-9 .8-12 2.2Z" fill="#1e0e38" stroke="#c084fc" stroke-opacity="0.5" stroke-width="1"/>
      <path d="M17.5 17.5 23.5 5l7 12.5" fill="#170b2b" stroke="#c084fc" stroke-opacity="0.55" stroke-width="1" stroke-linejoin="round"/>
      <!-- Cat head & ears -->
      <path d="M15 24l1.5-5.5 4.8 3.2h5.4l4.8-3.2L33 24c1.2 4.5 1 11-2.5 14.5-2.3 2.2-10.7 2.2-13 0C14 35 13.8 28.5 15 24Z" fill="#08050f"/>
      <!-- Amber eyes -->
      <ellipse cx="20.3" cy="27.5" rx="2.2" ry="1.8" fill="#fbbf24"/>
      <ellipse cx="27.7" cy="27.5" rx="2.2" ry="1.8" fill="#fbbf24"/>
      <circle cx="20.5" cy="27.5" r="0.75" fill="#08050f"/>
      <circle cx="27.9" cy="27.5" r="0.75" fill="#08050f"/>
      <!-- Tiny nose & crescent collar -->
      <path d="M23.2 30.8h1.6l-.8 1Z" fill="#e879f9"/>
      <path d="M18 37.5c3.5 1.5 8.5 1.5 12 0" stroke="#a855f7" stroke-width="1.5" stroke-linecap="round"/>
      <circle cx="24" cy="39.3" r="1.4" fill="#fbbf24"/>
    </svg>
  `;
}

/**
 * Hero Witch's Window + Black Cat Familiar Mascot Scene (3 distinct poses: perched, stargazing, curled).
 * Directly mirrors D1.jpg's arched window + curtains + open book composition in dark evil-purple!
 */
export function renderBlackCatHeroScene(pose = "perched") {
  const safePose = pose === "stargazing" || pose === "curled" ? pose : "perched";

  let catMarkup = "";
  if (safePose === "stargazing") {
    // Cat leaning up toward the crescent moon, tail lifted high
    catMarkup = `
      <g class="cat-pose cat-stargazing">
        <ellipse cx="222" cy="194" rx="34" ry="6" fill="#05030a" opacity="0.65"/>
        <!-- High arched magic tail -->
        <path d="M244 184c24-2 36-22 28-44-4-11-16-14-18-5" fill="none" stroke="#080510" stroke-width="10" stroke-linecap="round"/>
        <path d="M244 184c24-2 36-22 28-44-4-11-16-14-18-5" fill="none" stroke="#a855f7" stroke-opacity="0.45" stroke-width="1.3" stroke-linecap="round"/>
        <!-- Stretching torso -->
        <path d="M202 192c-2-24 6-46 21-54 14-7 25 6 24 28-.6 12-4 22-9 26h-36Z" fill="#090612" stroke="#c084fc" stroke-opacity="0.42" stroke-width="1.3"/>
        <!-- Tilted head gazing at the moon -->
        <g transform="translate(221,126) rotate(-14)">
          <path d="M-16 6l-3-16 11 7a16 16 0 0 1 16 0l11-7-3 16c1 9-5 15-16 15S-17 15-16 6Z" fill="#090612" stroke="#c084fc" stroke-opacity="0.5" stroke-width="1.3" stroke-linejoin="round"/>
          <ellipse cx="-6" cy="5" rx="3.4" ry="2.6" fill="#fbbf24"/>
          <ellipse cx="7" cy="5" rx="3.4" ry="2.6" fill="#fbbf24"/>
          <rect x="-6.6" y="3.2" width="1.2" height="3.6" rx="0.6" fill="#090611"/>
          <rect x="6.4" y="3.2" width="1.2" height="3.6" rx="0.6" fill="#090611"/>
          <circle cx="-5" cy="4.2" r="0.8" fill="#fff7ed"/>
          <circle cx="8" cy="4.2" r="0.8" fill="#fff7ed"/>
        </g>
        <!-- Crescent moon collar charm -->
        <path d="M214 147c6 2.5 14 2.5 20 0" stroke="#a855f7" stroke-width="2" stroke-linecap="round"/>
        <path d="M224 150a3.4 3.4 0 1 0 3 5 2.7 2.7 0 1 1-3-5Z" fill="#fbbf24"/>
      </g>`;
  } else if (safePose === "curled") {
    // Cozy sleeping black cat curled on the windowsill beside the spellbook
    catMarkup = `
      <g class="cat-pose cat-curled">
        <ellipse cx="226" cy="194" rx="44" ry="6.5" fill="#05030a" opacity="0.7"/>
        <!-- Curled oval body -->
        <path d="M188 188c0-20 18-32 40-31 20 1 34 12 34 27 0 8-8 11-22 11h-30c-14 0-22-2-22-7Z" fill="#090612" stroke="#c084fc" stroke-opacity="0.45" stroke-width="1.3"/>
        <!-- Tail wrapped around front -->
        <path d="M256 184c9 0 13-8 6-14-7-5-19 2-25 14" fill="none" stroke="#150d26" stroke-width="9" stroke-linecap="round"/>
        <path d="M256 184c9 0 13-8 6-14" fill="none" stroke="#a855f7" stroke-opacity="0.45" stroke-width="1.2" stroke-linecap="round"/>
        <!-- Resting head with peaceful closed golden lashes -->
        <g transform="translate(206,166) rotate(8)">
          <path d="M-15 4l-2-13 9 6a14 14 0 0 1 14 0l9-6-2 13c1 8-5 13-14 13S-16 12-15 4Z" fill="#090612" stroke="#c084fc" stroke-opacity="0.5" stroke-width="1.3" stroke-linejoin="round"/>
          <path d="M-9 5q3 3 6 0M3 5q3 3 6 0" fill="none" stroke="#fbbf24" stroke-width="2" stroke-linecap="round"/>
          <path d="M-1 9h2l-1 1.4Z" fill="#e879f9"/>
        </g>
        <!-- Tiny floating zzz magic sparkles -->
        <path d="M242 146l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z" fill="#d8b4fe" opacity="0.8"/>
      </g>`;
  } else {
    // Default "perched": regal witch's black cat sitting tall on the sill with glowing eyes & witch hat silhouette accent
    catMarkup = `
      <g class="cat-pose cat-perched">
        <ellipse cx="222" cy="194" rx="36" ry="6" fill="#05030a" opacity="0.7"/>
        <!-- Graceful S-curve tail -->
        <path d="M244 188c22 0 32-11 26-26-4-10-16-10-13-22" fill="none" stroke="#080510" stroke-width="9.5" stroke-linecap="round"/>
        <path d="M244 188c22 0 32-11 26-26-4-10-16-10-13-22" fill="none" stroke="#a855f7" stroke-opacity="0.48" stroke-width="1.3" stroke-linecap="round"/>
        <!-- Regal seated body -->
        <path d="M198 192c2-22 7-42 24-44 17 2 22 22 24 44 0 2-6 3-24 3s-24-1-24-3Z" fill="#090612" stroke="#c084fc" stroke-opacity="0.45" stroke-width="1.3"/>
        <!-- Subtle plum core sheen -->
        <path d="M214 156c6-3 14 2 16 18 1 8-1 14-5 17-7-2-13-16-11-35Z" fill="#1f1138" opacity="0.75"/>
        <!-- Cat Head -->
        <g transform="translate(222,130)">
          <path d="M-17 6l-3-17 12 7.5a16 16 0 0 1 16 0L20-11l-3 17c1 10-6 16-17 16S-18 16-17 6Z" fill="#090612" stroke="#c084fc" stroke-opacity="0.55" stroke-width="1.3" stroke-linejoin="round"/>
          <!-- Inner ear violet tint -->
          <path d="M-15-5l1.5 6 5-2.5Z" fill="#4c1d95" opacity="0.75"/>
          <path d="M15-5l-1.5 6-5-2.5Z" fill="#4c1d95" opacity="0.75"/>
          <!-- Luminous Amber Witch-Cat Eyes -->
          <ellipse cx="-6.8" cy="5.5" rx="3.5" ry="2.7" fill="#fbbf24"/>
          <ellipse cx="6.8" cy="5.5" rx="3.5" ry="2.7" fill="#fbbf24"/>
          <rect x="-7.4" y="3.5" width="1.2" height="4" rx="0.6" fill="#090611"/>
          <rect x="6.2" y="3.5" width="1.2" height="4" rx="0.6" fill="#090611"/>
          <circle cx="-5.6" cy="4.4" r="0.9" fill="#fffbeb"/>
          <circle cx="8" cy="4.4" r="0.9" fill="#fffbeb"/>
          <!-- Tiny orchid nose & whiskers -->
          <path d="M-1.5 10.5h3L0 12.2Z" fill="#e879f9"/>
          <path d="M-15 10l-9-1M-15 13l-8 2M15 10l9-1M15 13l8 2" stroke="#c084fc" stroke-opacity="0.45" stroke-width="1" stroke-linecap="round"/>
        </g>
        <!-- Collar & glowing moon amulet -->
        <path d="M210 151c7 3 17 3 24 0" stroke="#9333ea" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M222 153.5a3.6 3.6 0 1 0 3.2 5.2 2.8 2.8 0 1 1-3.2-5.2Z" fill="#fbbf24"/>
      </g>`;
  }

  return `
    <svg class="hero-scene-svg" data-mascot="black-cat-hero" viewBox="0 0 380 230" role="img" aria-label="Black cat witch familiar ${safePose} on a moonlit arched window sill">
      <defs>
        <linearGradient id="nightSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#190b33"/>
          <stop offset="55%" stop-color="#351463"/>
          <stop offset="100%" stop-color="#581c87"/>
        </linearGradient>
        <radialGradient id="moonGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#e879f9" stop-opacity="0.5"/>
          <stop offset="55%" stop-color="#9333ea" stop-opacity="0.18"/>
          <stop offset="100%" stop-color="#9333ea" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="curtainGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#271248"/>
          <stop offset="100%" stop-color="#120822"/>
        </linearGradient>
        <linearGradient id="sillGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#281642"/>
          <stop offset="100%" stop-color="#11091f"/>
        </linearGradient>
        <clipPath id="archClip">
          <path d="M132 192V94c0-48 39-84 90-84s90 36 90 84v98H132Z"/>
        </clipPath>
      </defs>

      <!-- Arched Gothic Window Backdrop -->
      <g clip-path="url(#archClip)">
        <rect x="132" y="10" width="180" height="184" fill="url(#nightSky)"/>
        <!-- Arcane Moon Aura -->
        <circle cx="242" cy="72" r="56" fill="url(#moonGlow)"/>
        <!-- Crescent Moon -->
        <path d="M248 48a20 20 0 1 0 14 34 15.5 15.5 0 1 1-14-34Z" fill="#f5d0fe"/>
        <!-- Stars -->
        <circle cx="166" cy="48" r="1.4" fill="#e9d5ff"/>
        <circle cx="195" cy="34" r="1.1" fill="#f5d0fe"/>
        <circle cx="282" cy="44" r="1.5" fill="#fde68a"/>
        <circle cx="176" cy="84" r="1" fill="#c084fc"/>
        <path d="M198 62l1.8 4.2 4.2 1.8-4.2 1.8-1.8 4.2-1.8-4.2-4.2-1.8 4.2-1.8 1.8-4.2Z" fill="#fde68a" opacity="0.85"/>
        <!-- Distant Misty Purple Hills -->
        <path d="M130 156c28-22 66-26 102-8 28 14 54 6 82-12v58H130v-38Z" fill="#220e3f" opacity="0.85"/>
        <path d="M130 174c34-18 76-12 114 4 24 10 48 6 70-6v24H130v-22Z" fill="#140826"/>
        <!-- Subtle Window Mullion Lines -->
        <path d="M222 10v182M132 108h180" stroke="#7e22ce" stroke-opacity="0.3" stroke-width="1.5"/>
      </g>

      <!-- Arched Window Frame -->
      <path d="M132 192V94c0-48 39-84 90-84s90 36 90 84v98" fill="none" stroke="#9333ea" stroke-opacity="0.55" stroke-width="2.5"/>

      <!-- Left Velvet Curtain -->
      <path d="M108 0h48c-12 46-18 110-12 192h-36V0Z" fill="url(#curtainGrad)" stroke="#581c87" stroke-opacity="0.4" stroke-width="1.2"/>
      <!-- Right Velvet Curtain with Witch Ribbon Tie -->
      <path d="M288 0h66v192h-40c6-52 2-94-12-124 8-22 6-46-14-68Z" fill="url(#curtainGrad)" stroke="#581c87" stroke-opacity="0.4" stroke-width="1.2"/>
      <path d="M312 88c10-6 22-4 28 2-6 8-18 10-28 4Z" fill="#7c3aed" stroke="#d8b4fe" stroke-opacity="0.6" stroke-width="1"/>

      <!-- Stone/Wood Windowsill -->
      <rect x="26" y="192" width="334" height="38" rx="10" fill="url(#sillGrad)"/>
      <line x1="26" y1="192" x2="360" y2="192" stroke="#a855f7" stroke-opacity="0.45" stroke-width="1.5"/>

      <!-- Open Grimoire Spellbook (left of window, echoing D1.jpg's open book!) -->
      <g transform="translate(46,162)">
        <path d="M4 28 14 4h40l4 24H4Z" fill="#1e1333" stroke="#9333ea" stroke-opacity="0.6" stroke-width="1.2"/>
        <path d="M58 28 54 4h40l10 24H58Z" fill="#25173f" stroke="#9333ea" stroke-opacity="0.6" stroke-width="1.2"/>
        <line x1="56" y1="5" x2="56" y2="29" stroke="#c084fc" stroke-opacity="0.6" stroke-width="1.2"/>
        <path d="M20 12h24M18 18h26M64 12h22M64 18h24" stroke="#a78bfa" stroke-opacity="0.45" stroke-width="1.2" stroke-linecap="round"/>
        <!-- Ribbon bookmark -->
        <path d="M74 4v18l4-3 4 3V4Z" fill="#e879f9" opacity="0.8"/>
      </g>

      <!-- Glowing Amethyst Potion Bottle beside the book -->
      <g transform="translate(154,152)">
        <path d="M10 14V6h8v8l7 10a10 10 0 0 1-22 0l7-10Z" fill="#2e1065" stroke="#c084fc" stroke-opacity="0.65" stroke-width="1.3"/>
        <path d="M6 27a9 9 0 0 0 16 0c-3-2-13-2-16 0Z" fill="#a855f7" opacity="0.75"/>
        <rect x="11" y="2" width="6" height="4" rx="1.2" fill="#d8b4fe"/>
        <circle cx="14" cy="24" r="1.5" fill="#fde68a"/>
      </g>

      <!-- The Witch's Black Cat Familiar -->
      ${catMarkup}
    </svg>
  `;
}

/**
 * Default atmospheric Black Cat Altar illustration when no custom Photo of the Day is uploaded.
 */
export function renderDefaultAltarArt() {
  return `
    <svg class="altar-art-svg" viewBox="0 0 420 240" role="img" aria-label="Moonlit witch altar with black cat silhouette and amethyst crystals">
      <defs>
        <linearGradient id="altarSky" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1b0c34"/>
          <stop offset="50%" stop-color="#301259"/>
          <stop offset="100%" stop-color="#120821"/>
        </linearGradient>
        <radialGradient id="altarMoon" cx="50%" cy="45%" r="50%">
          <stop offset="0%" stop-color="#e879f9" stop-opacity="0.45"/>
          <stop offset="100%" stop-color="#7c3aed" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="420" height="240" fill="url(#altarSky)"/>
      <circle cx="210" cy="108" r="95" fill="url(#altarMoon)"/>
      <!-- Large Arcane Circle -->
      <circle cx="210" cy="108" r="64" fill="none" stroke="#c084fc" stroke-opacity="0.32" stroke-width="1.2" stroke-dasharray="4 5"/>
      <circle cx="210" cy="108" r="52" fill="none" stroke="#e879f9" stroke-opacity="0.22" stroke-width="1"/>
      <!-- Crescent Moon Halo -->
      <path d="M214 66a30 30 0 1 0 22 51 23 23 0 1 1-22-51Z" fill="#f5d0fe" opacity="0.9"/>
      <!-- Stars -->
      <path d="M110 62l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z" fill="#fde68a" opacity="0.85"/>
      <path d="M318 76l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5 1.5-4Z" fill="#e9d5ff" opacity="0.8"/>
      <circle cx="145" cy="48" r="1.5" fill="#e9d5ff"/>
      <circle cx="290" cy="48" r="1.5" fill="#fde68a"/>
      <!-- Amethyst Crystal Clusters -->
      <path d="M62 240l14-62 18 14 8 48H62Z" fill="#4c1d95" stroke="#c084fc" stroke-opacity="0.5" stroke-width="1.2"/>
      <path d="M88 240l10-38 14 10 6 28H88Z" fill="#6d28d9" stroke="#e9d5ff" stroke-opacity="0.45" stroke-width="1"/>
      <path d="M320 240l12-46 18-10 14 56h-44Z" fill="#4c1d95" stroke="#c084fc" stroke-opacity="0.5" stroke-width="1.2"/>
      <!-- Seated Black Cat Silhouette Centerpiece -->
      <path d="M180 240c4-34 10-62 30-66 20 4 26 32 30 66h-60Z" fill="#090611" stroke="#c084fc" stroke-opacity="0.45" stroke-width="1.2"/>
      <path d="M236 226c24-2 36-18 28-36-5-10-16-8-14-18" fill="none" stroke="#090611" stroke-width="10" stroke-linecap="round"/>
      <g transform="translate(210,152)">
        <path d="M-19 7l-4-19 14 8.5a18 18 0 0 1 18 0L23-12l-4 19c1 11-7 18-19 18S-20 18-19 7Z" fill="#090611" stroke="#c084fc" stroke-opacity="0.55" stroke-width="1.3" stroke-linejoin="round"/>
        <ellipse cx="-7.5" cy="6" rx="3.8" ry="2.8" fill="#fbbf24"/>
        <ellipse cx="7.5" cy="6" rx="3.8" ry="2.8" fill="#fbbf24"/>
        <rect x="-8.1" y="4" width="1.2" height="4" rx="0.6" fill="#090611"/>
        <rect x="6.9" y="4" width="1.2" height="4" rx="0.6" fill="#090611"/>
      </g>
    </svg>
  `;
}

/**
 * Interactive SVG Water Glass / Moonwater Cup (mirrors D1.jpg's 8 glasses row).
 */
export function renderWaterCup(filled = false) {
  return `
    <svg class="water-cup-svg ${filled ? "filled" : ""}" width="28" height="36" viewBox="0 0 28 36" aria-hidden="true">
      ${
        filled
          ? `<path d="M5.2 12h17.6l-1.9 18.6a2 2 0 0 1-2 1.8H9.1a2 2 0 0 1-2-1.8L5.2 12Z" fill="url(#cupFill)" opacity="0.9"/>
             <defs><linearGradient id="cupFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#93c5fd"/><stop offset="100%" stop-color="#6366f1"/></linearGradient></defs>`
          : ""
      }
      <path d="M4 5h20l-2.3 25.5a2.5 2.5 0 0 1-2.5 2.3H8.8a2.5 2.5 0 0 1-2.5-2.3L4 5Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
      ${filled ? `<path d="M5.5 12c3.5 1.4 13.5 1.4 17 0" fill="none" stroke="#dbeafe" stroke-opacity="0.7" stroke-width="1.2"/>` : ""}
    </svg>
  `;
}

/**
 * Expressive circular Mood Faces (directly echoing D1.jpg's 5-face row, mapped cleanly to our mood IDs).
 */
export const D1_MOOD_FACES = [
  { id: "Stressed 😣", short: "Awful", color: "#a78bfa", bg: "#2d204a", mouth: "M9 17.5q3-3 6 0", eyes: "sad" },
  { id: "Sad 🥺", short: "Low", color: "#93c5fd", bg: "#1d2a47", mouth: "M9.5 17q2.5-2 5 0", eyes: "dot" },
  { id: "Okay 🙂", short: "Okay", color: "#fbbf24", bg: "#3a2e16", mouth: "M9.5 16h5", eyes: "dot" },
  { id: "Happy 😊", short: "Good", color: "#f472b6", bg: "#3f1c35", mouth: "M9 15q3 3.2 6 0", eyes: "happy" },
  { id: "Amazing 😍", short: "Glowing", color: "#5eead4", bg: "#163632", mouth: "M8.5 14.5q3.5 4 7 0", eyes: "sparkle" },
];

export function renderMoodFaceSvg(face, size = 34) {
  let eyesSvg = `<circle cx="9.2" cy="10.5" r="1.25" fill="#0d0917"/><circle cx="14.8" cy="10.5" r="1.25" fill="#0d0917"/>`;
  if (face.eyes === "sad") {
    eyesSvg = `<path d="M8 9.2 10.6 11M16 9.2 13.4 11" stroke="#0d0917" stroke-width="1.6" stroke-linecap="round"/><circle cx="9.3" cy="11.5" r="1" fill="#0d0917"/><circle cx="14.7" cy="11.5" r="1" fill="#0d0917"/>`;
  } else if (face.eyes === "sparkle") {
    eyesSvg = `<path d="M8 10.8q1.4-2 2.8 0M13.2 10.8q1.4-2 2.8 0" fill="none" stroke="#0d0917" stroke-width="1.7" stroke-linecap="round"/>`;
  }
  return `
    <svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="${face.color}"/>
      ${eyesSvg}
      <path d="${face.mouth}" fill="none" stroke="#0d0917" stroke-width="1.7" stroke-linecap="round"/>
    </svg>
  `;
}

/**
 * Crisp Live Analog Clock SVG (matches D1.jpg's bottom-left analog clock widget).
 */
export function renderAnalogClockSvg(now = new Date()) {
  const h = now.getHours() % 12;
  const m = now.getMinutes();
  const s = now.getSeconds();
  const hourDeg = h * 30 + m * 0.5;
  const minDeg = m * 6 + s * 0.1;
  const secDeg = s * 6;

  const ticks = Array.from({ length: 12 }, (_, i) => {
    const major = i % 3 === 0;
    return `<line x1="50" y1="${major ? 8 : 10}" x2="50" y2="${major ? 16 : 14}" stroke="${
      major ? "#c084fc" : "#5b4880"
    }" stroke-width="${major ? 2 : 1.2}" stroke-linecap="round" transform="rotate(${i * 30} 50 50)"/>`;
  }).join("");

  return `
    <svg class="analog-clock" width="106" height="106" viewBox="0 0 100 100" role="img" aria-label="Analog clock">
      <circle cx="50" cy="50" r="46" fill="#0d0918" stroke="#3d2d63" stroke-width="2"/>
      ${ticks}
      <line id="clockHourHand" x1="50" y1="50" x2="50" y2="26" stroke="#f5f0ff" stroke-width="3.2" stroke-linecap="round" transform="rotate(${hourDeg} 50 50)"/>
      <line id="clockMinHand" x1="50" y1="50" x2="50" y2="18" stroke="#c084fc" stroke-width="2.2" stroke-linecap="round" transform="rotate(${minDeg} 50 50)"/>
      <line id="clockSecHand" x1="50" y1="56" x2="50" y2="16" stroke="#fbbf24" stroke-width="1.2" stroke-linecap="round" transform="rotate(${secDeg} 50 50)"/>
      <circle cx="50" cy="50" r="3" fill="#fbbf24"/>
    </svg>
  `;
}
