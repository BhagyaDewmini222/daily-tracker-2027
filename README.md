# 🐈‍⬛ MY 2027 — Witch's Black Cat Dashboard & Luka AI Companion

A dark-fantasy, obsidian-and-violet personal **2027 Life Planner, Predictive Insights Dashboard, Installable Web PWA, and Lightweight Standalone Android APK** featuring **Luka** — an autonomous, interactive Black Cat Spirit familiar and voice-controlled AI companion.

- **Live Web App (PWA):** [https://bhagyadewmini222.github.io/daily-tracker-2027/](https://bhagyadewmini222.github.io/daily-tracker-2027/)
- **Latest Public Android APK:** [Download `MY-2027-WitchCat.apk` (GitHub Releases)](https://github.com/BhagyaDewmini222/daily-tracker-2027/releases/latest)
- **Automated APK Builds:** GitHub Actions (`.github/workflows/build-apk.yml`) builds both the clean public APK and an optional private AI-preconfigured APK on every push to `main`.

---

## Table of Contents

1. [Core Features & Views](#core-features--views)
2. [Meet Luka — Interactive Black Cat Spirit & Gestures](#meet-luka--interactive-black-cat-spirit--gestures)
3. [Android APK Exclusive Features (Universal Multi-Provider AI, Voice & Spoken English Trainer)](#android-apk-exclusive-features)
4. [Universal 6-Provider Single-Key AI Setup Guide](#universal-6-provider-single-key-ai-setup-guide)
5. [Background Notification Service (Android APK & PWA)](#background-notification-service)
6. [Installing on Mobile & Desktop](#installing-on-mobile--desktop)
7. [Architecture & Project Structure](#architecture--project-structure)
8. [Running Locally, Testing & Building APKs](#running-locally-testing--building-apks)
9. [Firebase Cloud Login & Real-Time Sync Setup](#firebase-cloud-login--real-time-sync-setup)
10. [Security, Privacy & Backup](#security-privacy--backup)
11. [Troubleshooting](#troubleshooting)
12. [License](#license)

---

## Core Features & Views

MY 2027 is engineered with zero-build native ES modules, GPU-composited animations, custom **Spooky Witch Tree Branch SVG Borders**, an **Enchanted Witch Forest** firefly motion backdrop (auto-adapting to phone RAM/CPU tier), and **100% custom Arcane Date, Month & Time Pickers** (zero raw browser date/time popups anywhere in the app).

| View | What It Does |
| --- | --- |
| **Home Dashboard** | Hero sanctuary greeting with customizable photo (local storage + browser cache), analog & digital live clocks, Daily Focus card, **Timetable Builder** (Student, University, Office, A/L templates + custom rows + draggable Arcane Time Picker), interactive Daily Checklist with historical past-day snapshots, Quick Tasks with carryover detection, Water Hydration tracker, Mood quick-strip, Arcane Score (`/100`), XP Level & Rank, and live GPS/IP Weather. |
| **Calendar** | Witch-branch-framed monthly calendar showing daily completion density, perfect-day stars (`★`), mood indicators, and 1-tap jump to any date in 2027. |
| **Insights & Intelligence** | Separately optimized **Desktop Command Center** and **Mobile App** graphical analytics: 4 animated **Vital Pulse SVG Radial Gauges** (14-Day Momentum + Grade `S/A/B/C/D`, 7-Day Focus, Burnout & Energy Shield, 2027 Year Orbit), interactive **`7D` / `14D` Momentum Wave** spline chart with tap/focus day inspector, staggered spring-grow **Weekly Discipline Bars**, **LKR Cashflow Income vs Expense** flow & category spectrum, **30-Day Habit Resilience** meters with strongest weekday, **Goal Velocity** timelines, and **Monthly Summary & Emotional Mood Color Spectrum**. |
| **Goals & Vision** | Create, edit, and track measurable 2027 milestones with drag progress sliders, overdue/days-left badges, quick deadline chips, and custom **Arcane Date Picker**. |
| **Habits** | Daily ritual tracking with automatic streak engine, milestone celebrations, 30-day resilience scoring, and tonight's at-risk streak warnings. |
| **Journal** | Personal 2027 grimoire with 700ms debounced silent auto-save (never loses cursor focus), quick reflection prompts, word counter, keyword search, and custom **Arcane Date Picker**. |
| **Mood Tracker** | Expressive custom circular SVG mood faces (`Happy`, `Amazing`, `Okay`, `Tired`, `Stressed`, `Sad`), monthly distribution bars, custom **Arcane Date Picker**, and custom **Arcane Month Picker** (`All time` or any month). |
| **Money Tracker (LKR)** | Exact cent-safe Sri Lankan Rupee (`LKR`) income & expense tracking, quick-fill amount chips, category breakdowns, savings rate, daily burn-rate & month-end balance forecast, monthly filters, and custom **Arcane Date Picker**. |
| **Reminders** | Smart scheduled reminders with `+15m` / `+1h` snooze, quick presets (`In 15m`, `Tonight 8 PM`, `Tomorrow 8 AM`), custom dual-tab **Arcane Calendar + 360° Draggable Clock Picker**, and native background OS alarms. |
| **Settings & Profile** | Display name, target year, daily water goal, mobile density (`Compact` / `Cozy` / `Large`), forest motion toggle, Background Notification engine controls & 5s test, Firebase Cloud Login/Sync + diagnostics, **APK-only Universal AI & Voice Controls**, PWA Install, 1-click JSON Backup Export/Import (with pre-import rollback), and local reset. |

### Custom Arcane Date, Month & 360° Draggable Time Picker

Every date, month, and time field across the entire app uses `ArcaneTimePicker` (`src/views/timePicker.js`):
- **Timetable Mode**: Continuous 360° touch/mouse draggable SVG clock dial, shortest-path hand rotation, glowing arc trail, horizontal minute scrubber, `+1m/+5m/+15m` steppers, and optional Start–End time range.
- **Date & Time Mode** (Reminders): Dual-tab custom **Arcane Calendar Grid** + **360° Clock Dial** with quick presets.
- **Date Mode** (Goals, Money, Journal, Mood): Custom witch-calendar grid with Year/Month steppers, quick presets (`Today`, `Tomorrow`, `+1 Week`, `+1 Month`), and optional `Clear`.
- **Month Mode** (Mood Filter): Custom 12-month grimoire grid + year switcher + `All time` quick pill.

---

## Meet Luka — Interactive Black Cat Spirit & Gestures

Luka is a live, physics-smoothed roaming Black Cat Spirit familiar that glides across every screen, watches your progress, reacts to typing/actions, and helps you decide what to do next.

| Gesture / Action | How Luka Reacts |
| --- | --- |
| **Roam & Catch** | Luka roams freely like a real cat. Touching/interacting catches him in place for **10 seconds** before he wanders again. |
| **Rub / Drag Quickly** | **Pets Luka** — purring crescent eyes (`^ ^`), rosy blush cheeks, rising hearts, affection XP (`♥`), and immediate forgiveness if hurt or angry. |
| **Hold 1 Second & Drag** | Golden progress ring charges around Luka → **pick up & move Luka** anywhere on screen. |
| **Double-Tap (`2×`)** | Opens **Luka's AI Chat & Familiar Menu** (expandable full-screen ChatGPT/Gemini-style chat sheet `⤢`, voice button, Next Smart Move, Decide Oracle, Sleep/Wake, and shortcuts). |
| **Single-Tap (`1×`)** | **Bonks / Hits Luka** — reacts immediately **even while sleeping** (jolting awake!). Continuous hits escalate emotionally and angrily: **Hurt/Shock** (`1`) → **Emotional Crying** (`2`) → **Angry** (`3`) → **Furious Warning** (`4`) → **Wild Beast Rampage** (`5+`). Rub/pet him to say sorry and calm him down! |
| **Sleep Mode (`🌙`)** | Curls up peacefully on a moonbeam pillow with closed eyes, slow breathing, and floating `z Z z` particles. |
| **Idle 4 Seconds** | Shares short, funny, encouraging or smart contextual 1–2 sentence thoughts; if ignored repeatedly, enters playful bother mode asking for pets. |
| **Ignored (`1 min` Web / `5 min` APK)** | Transforms into a **Giant Furry Cute-Horror Wild Beast** (bristling multi-layer shadow fur, curved crimson horns, glowing horror-cute slit eyes, 4-fang snarling grin, bottle-brush spiky tail & glowing claws) that pounces across the page visually cracking & eating cards (non-destructive — zero user data is ever deleted!). **Rub/pet Luka 5 times** (or refresh) to calm him and magically restore every card. |

---

## Android APK Exclusive Features

The public Web PWA remains 100% private and keyless. When running inside the standalone **Android APK** (`isNativeAndroidApk() === true`), Luka unlocks a full native hidden-assistant suite:

- **Universal AI Brain (6 Providers, 1 Active Key)**: Chat naturally about anything (life, studies, jokes, advice, coding) AND autonomously control **every feature in the app** (create/edit/delete/clear timetable rows, add/complete/delete tasks, habits, goals, LKR income/expenses, reminders, journal entries, mood, water, focus, profile settings, calendar navigation, weather refresh, undo, and multi-action chains in a single turn).
- **Bilingual English + Sinhala (`සිංහල`) + Multi-Style Singlish & Broken English**:
  - Typed chat automatically detects English, broken English, SMS/phonetic Sri Lankan Singlish (e.g. `khmd`, `mkd krnne bn`, `watura ekk dnna`, `500k wiyadam una`), and Sinhala script, replying in the matching language.
  - Voice input includes a clean **`[🎤 EN | 🎤 සිං]`** toggle for accurate speech recognition while typed chat stays 100% auto-detect.
- **Funny Modern Spoken English Trainer**: Automatically detects broken English or Singlish-to-English requests and offers bite-sized **Glow-Up**, **Shadowing (`🔊 Hear & Shadow` / `🎤 Say It Back`)**, **Roleplay**, **Singlish Bridge**, and **Modern Vocab** coaching with Fluency XP & Rank progression.
- **Popup-Free Background Voice Recognition (`LukaSpeechPlugin.java`)**:
  - Runs invisibly in the background (`popup: false`) with live reactive Luka ear/soundwave animations, real-time partial captions, and RMS voice bounce — zero intrusive Google popup window!
  - 4-stage self-healing recognizer cascade (`primary` → `fallback` → `offline preferred` → Android 12+ on-device recognizer), 8 n-best hypotheses, `CONFIDENCE_SCORES` + command/domain scoring, 140ms anti-echo post-TTS guard, and phonetic normalization (`Luca`/`Looker`/`Loka`/`ලුකා` → `Luka`/`ලූකා`).
- **Alvin-Style Boy-Chipmunk Voice (`speakChipmunk`)**:
  - Direct native Android `TextToSpeech` using installed local male voices pitched to `1.74×` at a clear, relaxed speed (`0.88` EN / `0.84` SI), `USAGE_MEDIA` speaker routing, automatic uninstalled-voice filtering, Unicode-safe emoji/surrogate sanitization (zero UTF-16 lone surrogate crashes), and automatic async fallback retry.
- **Proactive Mistake & Anomaly Watcher**: Gently alerts you if you add duplicate tasks/reminders, schedule past dates, or log unusually large expenses.
- **Extended 5-Minute Beast Timer**: Gives you 5 full minutes before Wild Beast mode triggers inside the mobile app (1 minute on Web).

---

## Universal 6-Provider Single-Key AI Setup Guide

Inside the Android APK, go to **Settings → Luka Universal AI Brain**.
**Rule:** Only **one API key** can be connected at a time — pasting a new key automatically replaces the previous one, and tapping **Disconnect** returns Luka to offline Local Brain mode.

When you paste any key, Luka **automatically detects the provider and assigns the best fast, bilingual, JSON-agent model**:

| Provider | Key Prefix | Auto-Assigned Primary Model | Automatic Fallback | Where to Get a Key |
| --- | --- | --- | --- | --- |
| **Google AI (Gemini)** | `AIza…` | `gemini-2.5-flash` *(top Sinhala/Singlish + blazing fast)* | `gemini-2.0-flash` | [Google AI Studio](https://aistudio.google.com/apikey) |
| **OpenAI** | `sk-proj-…` / `sk-…` | `gpt-4.1-mini` | `gpt-4o-mini` | [OpenAI Platform](https://platform.openai.com/api-keys) |
| **DeepSeek** | `sk-<32 hex>` *(or auto cross-probe)* | `deepseek-chat` *(DeepSeek-V3)* | `deepseek-reasoner` | [DeepSeek Platform](https://platform.deepseek.com/api_keys) |
| **Anthropic Claude** | `sk-ant-…` | `claude-sonnet-4-20250514` | `claude-3-5-haiku-20241022` | [Anthropic Console](https://console.anthropic.com/) |
| **xAI Grok** | `xai-…` | `grok-3-mini` | `grok-3-latest` | [xAI Console](https://console.x.ai/) |
| **NVIDIA NIM** | `nvapi-…` | `nvidia/nemotron-3-ultra-550b-a55b` (`qwen/qwen4-35b-a3b` for Sinhala) | `nvidia/nemotron-3.5-super-vl-120b-a12b` | [NVIDIA Build](https://build.nvidia.com/) |

> **Smart `sk-` Cross-Detection:** Because both OpenAI and DeepSeek use `sk-` prefixes, Luka auto-detects `sk-proj-…` as OpenAI and 32-hex `sk-…` as DeepSeek — and if an ambiguous `sk-…` key returns HTTP `401/403`, Luka automatically cross-probes the sibling provider and remembers the working one. You can also manually pick a provider from the dropdown if needed.

### Optional: Pre-Bundling Your Personal `NVIDIA_API_KEY` via GitHub Secrets

If you fork/own this repository and want GitHub Actions to auto-build a private `MY-2027-WitchCat-AI-APK` artifact with your NVIDIA key pre-connected (while keeping the public repo and public Release APK 100% clean):
1. Open your GitHub repository → **Settings → Secrets and variables → Actions**.
2. Click **New repository secret**.
3. Name: `NVIDIA_API_KEY` — Value: your `nvapi-...` key.
4. Push to `main` or manually run **Actions → Build Lightweight Android APK → Run workflow**.
5. Download **`MY-2027-WitchCat-AI-APK`** from the workflow run's **Artifacts** section (private to logged-in repo members; NEVER published to public Releases or Git).

---

## Background Notification Service

MY 2027 includes a dual-engine device notification service so reminders and nudges reach you even outside the app:

### On Android APK (Native `AlarmManager` + Notification Channel)
- Uses `@capacitor/local-notifications` with high-priority channel `my2027_mina_alerts`, monochrome Black Cat status bar icon (`ic_stat_mina`), `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM` (Android 14+), `WAKE_LOCK`, and `RECEIVE_BOOT_COMPLETED`.
- Automatically schedules:
  - **Exact User Reminders** (including snoozed times)
  - **Today's Upcoming Timetable Blocks** (skips already completed blocks)
  - **Upcoming Goal Deadlines** (due today or tomorrow)
  - **Recurring Daily Nudges**: Hydration Check (`2:30 PM`), Streak Guard (`6:30 PM`), and Moonlight Check-in (`7:45 PM`)
- Serialized alarm reconciliation preserves active immediate alerts and the **5-second background test alarm** (`Settings → Test in 5s (Background)` — tap and minimize the app to verify!).
- If your phone restricts exact alarms on Android 12–14, tap **⏰ Exact Alarms** in Settings to grant exact scheduling.

### On Installed Web PWA (Service Worker + IndexedDB)
- `sw.js` stores your schedule snapshot in IndexedDB (`my2027_notif_db`), registers **Periodic Background Sync** (`my2027-mina-check`) and **Background Sync** (`my2027-mina-sync`), and delivers native OS notifications via `registration.showNotification` with interactive quick-action buttons (`✓ Mark Done`, `⏰ +1h Snooze`, `💧 +1 Glass`, `🔥 Check Off`).

---

## Installing on Mobile & Desktop

### Option A: Android Standalone APK (Recommended for Android Phones)
1. Download **`MY-2027-WitchCat.apk`** from [GitHub Releases](https://github.com/BhagyaDewmini222/daily-tracker-2027/releases/latest) (or your private **`MY-2027-WitchCat-AI-APK`** from GitHub Actions Artifacts).
2. Open the APK on your Android phone (allow *"Install unknown apps"* for your browser/file manager if prompted).
3. On first launch, complete the **Permission Setup Wizard** (Notifications, Location for Weather, Microphone for Luka Voice).
4. *(Optional)* Open **Settings → Luka Universal AI Brain** to connect any single AI API key.

### Option B: Install as a Portable PWA Through Browser (Android, iPhone, Windows, macOS, Linux)
- **Chrome / Edge / Brave (Desktop & Android):** Visit the [live website](https://bhagyadewmini222.github.io/daily-tracker-2027/), tap **Install App** in the sidebar / Settings (or the address-bar install icon).
- **iPhone / iPad (Safari):** Open the site in Safari → tap **Share** (`↑`) → **Add to Home Screen** → **Add**.

---

## Architecture & Project Structure

```text
daily-tracker-2027/
├── index.html                           # App shell, cute Luka splash loader, mobile Cat Logo topbar & CSP
├── manifest.webmanifest                 # PWA manifest (standalone mode, icons, theme #0b0616)
├── sw.js                                # Web PWA Service Worker (offline cache + IndexedDB background notifications)
├── capacitor.config.json                # Capacitor 6 Android app config (com.my2027.witchcat)
├── package.json                         # Zero-build test runner & Capacitor sync/Gradle scripts
├── styles/
│   └── app.css                          # Dark evil-purple design system, mobile/desktop Insights, Arcane pickers & Luka FX
├── icons/                               # PWA icons (192px, 512px) + favicon.svg
├── scripts/
│   └── sync-www.mjs                     # Packages 47 production files -> www/ (injects optional NVIDIA_API_KEY at build time)
├── src/
│   ├── main.js                          # App entry point, routing, overlays, swipe gestures & scheduler boot
│   ├── core/
│   │   └── store.js                     # Reactive local-first state store, undo stack, pre-import rollback & cloud sync hook
│   ├── domain/
│   │   ├── algorithms.js                # Calendar math, checklist snapshots, streaks, LKR precision, XP/Arcane score
│   │   ├── intelligence.js              # 14-day exponential momentum, burnout shield, habit resilience, goal velocity & burn-rate
│   │   ├── lukaEnglishCoach.js          # Modern Spoken English Trainer (5 strategies + Fluency XP/Rank)
│   │   ├── minaBrain.js                 # Luka local self-thinking brain, 1x-tap hit escalation, Wild Beast & smart nudges
│   │   ├── schema.js                    # State schema, XSS sanitization, DoS caps & legacy backup migration
│   │   └── templates.js                 # Timetable templates, mood options & LKR finance categories
│   ├── services/
│   │   ├── apkRuntimeConfig.js          # Clean runtime config placeholder (secret injected only during private CI build)
│   │   ├── firebaseSync.js              # Firebase Auth (Email/Google/Guest/Reset) + real-time Firestore non-destructive merge
│   │   ├── lukaAgentActions.js          # Full autonomous CRUD app command parser, batch executor & mistake watcher
│   │   ├── lukaNvidiaAi.js              # Universal 6-provider single-key AI engine (Gemini, OpenAI, DeepSeek, Claude, Grok, NVIDIA)
│   │   ├── lukaVoice.js                 # Bilingual detector, phonetic transcript normalizer, 8-hypothesis scorer & Chipmunk TTS
│   │   ├── nativeAndroid.js             # Capacitor Android bridge (serialized alarms, channel guard, GPS, back button)
│   │   ├── notifications.js             # Unified OS notification & scheduler service (Android APK + Web PWA)
│   │   ├── pwa.js                       # PWA install manager + APK legacy Service Worker auto-cleaner
│   │   ├── storage.js                   # Resilient LocalStorage persistence & photo/weather cache
│   │   └── weather.js                   # Multi-tier GPS -> IP -> cached Open-Meteo weather engine
│   ├── utils/
│   │   ├── date.js                      # Pure local calendar/date math utilities
│   │   ├── format.js                    # HTML escaping & LKR currency formatting
│   │   ├── image.js                     # Client-side photo compression & safe data-URL validation
│   │   └── mobilePerf.js                # Adaptive hardware performance tier detector (lite / balanced / high)
│   └── views/
│       ├── branchBorders.js             # Spooky gnarly witch tree branch SVG border decorator
│       ├── calendarView.js              # Monthly calendar view
│       ├── catSpirit.js                 # Luka roaming spirit, gestures, 1x-tap hit, Furry Cute-Horror Beast & AI chat sheet
│       ├── components.js                # Desktop sidebar, mobile Cat Logo topbar, bottom tabs, More sheet, toasts & modals
│       ├── forestBackdrop.js            # GPU-composited Witch Forest firefly canvas engine
│       ├── goalsView.js                 # Goals & milestones view
│       ├── habitsView.js                # Daily habits & streak view
│       ├── homeView.js                  # Home sanctuary, timetable builder, checklist, water & widgets
│       ├── icons.js                     # Custom SVG icons, Black Cat brand mark & mood faces
│       ├── journalView.js               # Auto-saving 2027 journal grimoire
│       ├── moneyView.js                 # LKR Money tracker & expense breakdowns
│       ├── moodView.js                  # Mood tracker & monthly history
│       ├── permissionOnboarding.js      # First-run native Android permission wizard
│       ├── profileView.js               # Settings, Universal AI Key manager, Cloud Sync, Notifications & Backup
│       ├── progressView.js              # Remade motioned graphical Insights & Intelligence dashboard
│       ├── remindersView.js             # Reminders scheduler with Arcane Date & Time picker
│       └── timePicker.js                # 4-mode Witch-Cat Arcane Date, Month & 360° Draggable Time Picker
├── android/                             # Capacitor 6 Android project
│   └── app/src/main/
│       ├── AndroidManifest.xml          # Location, Mic, Exact Alarm, Wake Lock, Boot & Speech/TTS <queries>
│       ├── res/drawable/ic_stat_mina.xml # Monochrome Black Cat notification icon
│       └── java/com/my2027/witchcat/
│           ├── MainActivity.java        # Registers LukaSpeechPlugin & unlocks async WebView media playback
│           └── LukaSpeechPlugin.java    # Native background SpeechRecognizer, Alvin Chipmunk TTS & multi-header HTTPS POST
├── .github/workflows/
│   └── build-apk.yml                    # Automated CI: tests -> public APK Release -> optional private AI APK Artifact
└── tests/                               # 54 automated Node.js unit, security, Firebase, E2E & APK verification tests
    ├── algorithms.test.mjs
    ├── deep-verification.test.mjs
    ├── e2e-full-simulation.test.mjs
    ├── firebase-auth-sync.test.mjs
    ├── intelligence-algorithms.test.mjs
    └── luka-apk-assistant.test.mjs
```

---

## Running Locally, Testing & Building APKs

### 1. Run the Web App Locally
Because MY 2027 uses native ES modules (`type="module"`), serve the project root over HTTP (do not open via `file://`):

```bash
git clone https://github.com/BhagyaDewmini222/daily-tracker-2027.git
cd daily-tracker-2027
npx serve .
# Or with Python:
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser.

### 2. Run the Full Automated Test Suite (54 Tests)

```bash
npm install
npm test
```

Covers date/calendar edge cases, duplicate-task safety, floating-point LKR cent precision, XSS & prototype-pollution security, Firebase cloud merge & payload trimming, 14-day predictive intelligence, Service Worker background delivery, Android alarm preservation, custom Arcane pickers, Luka gestures/hit escalation, all 6 AI providers, and voice accuracy scoring.

### 3. Build the Android APK Locally (Requires JDK 17 + Android SDK)

```bash
# Sync web assets into www/ and android/
npm run cap:sync

# Build debug APK -> android/app/build/outputs/apk/debug/app-debug.apk
npm run apk:debug

# Build release APK
npm run apk:release
```

---

## Firebase Cloud Login & Real-Time Sync Setup

MY 2027 works **100% offline local-first** with zero account required. Optional Cloud Sync supports **Email/Password**, **Google Sign-In**, **Password Reset**, and **Anonymous Guest Sync** (with 1-click upgrade to a permanent Email account) using non-destructive merging (`mergeWorkspaces`) and automatic photo payload trimming under Firestore's 1 MB document cap.

To connect your own Firebase project:
1. Create a project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Email/Password**, **Google**, and **Anonymous** providers in **Authentication → Sign-in method**.
3. Add your hosting domain (e.g., `bhagyadewmini222.github.io` and `localhost`) under **Authentication → Settings → Authorized domains**.
4. Create a **Cloud Firestore** database and apply per-user security rules:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

5. Update the Firebase config object in `src/services/firebaseSync.js` if deploying to your own Firebase project.

---

## Security, Privacy & Backup

- **Local-First Storage:** All workspace data lives in your device's browser/app storage first; cloud sync is strictly opt-in.
- **Zero Secrets in Git:** Personal AI API keys are stored **only** in your phone's local storage (or injected ephemerally into private GitHub Actions artifacts via `NVIDIA_API_KEY` secret) and are **never** committed to source or published to the public website/Release APK.
- **Hardened Input & XSS Protection:** Strict Content Security Policy (`index.html`), full HTML escaping (`esc()`), prototype-pollution guards, and schema-validated JSON backup imports (5 MB max) with automatic 1-click pre-import rollback.
- **Backups:** Export a full JSON snapshot anytime under **Settings → Data Backup & Restore** (automatically migrates legacy v1–v3 backups).

---

## Troubleshooting

- **Background notifications not firing on Android 12–14:** Open **Settings → Background Device Notification Engine**, ensure **Device Alerts On** is enabled, tap **⏰ Exact Alarms** if shown, disable strict battery optimization for *MY 2027* in Android App Info, and test using **Test in 5s (Background)** (then minimize the app).
- **Luka AI voice silent or offline:** Make sure **Cute AI Cat Voice output** is enabled in Settings, Android's *Speech Recognition & Synthesis from Google* has English/Sinhala voice data installed, and tap **🔊 Test Cat Voice** to inspect the live engine diagnostic.
- **Voice recognition says mic unavailable:** Grant **Microphone** permission in **Settings → Permissions** and ensure Google Speech Services is enabled on your phone (Luka automatically falls back to on-device recognition on Android 12+).
- **API key not responding:** Open **Settings → Luka Universal AI Brain**, check the auto-detected provider & model preview, ensure only one valid key is connected, and tap **Test Luka AI** to see the exact live response or HTTP diagnostic.
- **Weather not detecting location:** Grant **Location** permission in **Settings → Permissions**; if GPS is unavailable indoors, MY 2027 automatically falls back to IP geolocation and cached weather data.

---

## License

Licensed under the **GNU General Public License v3.0 (GPL-3.0)** — see [LICENSE](./LICENSE) for full details.

---

Made with 🖤💜 for a calmer, sharper, magical **2027**.
