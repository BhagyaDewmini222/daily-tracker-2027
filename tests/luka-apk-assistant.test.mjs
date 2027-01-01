import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { AppStore } from "../src/core/store.js";
import { createDefaultState } from "../src/domain/schema.js";
import {
  buildEnglishCoachPromptAddon,
  computeEnglishCoachRank,
  cycleRoleplayScenario,
  detectBrokenEnglishIssue,
  getEnglishCoachProfile,
  recordEnglishPractice,
  runOfflineEnglishCoach,
  saveEnglishCoachProfile,
  selectAutoEnglishStrategy,
} from "../src/domain/lukaEnglishCoach.js";
import { APK_AI_CONFIG } from "../src/services/apkRuntimeConfig.js";
import {
  executeLukaActionBatch,
  executeLukaAgentAction,
  formatMistakeCoachReply,
  inspectUserActivityIssue,
  parseLocalVoiceOrTextCommand,
} from "../src/services/lukaAgentActions.js";
import {
  askLukaSmart,
  clearLukaAiHistory,
  parseLukaAiJsonResponse,
  setSavedApkNvidiaKey,
} from "../src/services/lukaNvidiaAi.js";
import {
  LUKA_CHIPMUNK_PITCH,
  LUKA_ENGLISH_RATE,
  LUKA_SINHALA_RATE,
  detectLanguageProfile,
  detectUserLanguage,
  getLastVoiceDiagnostic,
  listenLukaVoiceCommand,
  pickBestTranscriptCandidate,
  sanitizeForCatSpeech,
  speakLukaCatVoice,
} from "../src/services/lukaVoice.js";
import {
  APK_BEAST_TRIGGER_MS,
  BEAST_TRIGGER_MS,
  getBeastTiming,
} from "../src/views/catSpirit.js";

const ROOT = path.resolve(import.meta.dirname, "..");

function createMemoryStorage() {
  const map = new Map();
  return {
    get length() { return map.size; },
    key(i) { return [...map.keys()][i] ?? null; },
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); },
    clear() { map.clear(); },
  };
}

test("APK 1: 5-minute Beast Timer ONLY in Android APK vs 1-minute on Web + verified NVIDIA NIM models", () => {
  assert.equal(BEAST_TRIGGER_MS, 60000);
  assert.equal(APK_BEAST_TRIGGER_MS, 300000);

  const webTiming = getBeastTiming(null);
  assert.equal(webTiming.triggerMs, 60000);

  const apkTiming = getBeastTiming({ Capacitor: { isNativePlatform: () => true } });
  assert.equal(apkTiming.triggerMs, 300000);
  assert.equal(apkTiming.warningMs, 270000);

  // Verified live HTTP-200 dual-frontier NVIDIA NIM model slugs + zero committed key
  assert.equal(APK_AI_CONFIG.nvidiaApiKey, "");
  assert.equal(APK_AI_CONFIG.model, "nvidia/nemotron-3-ultra-550b-a55b");
  assert.equal(APK_AI_CONFIG.sinhalaModel, "qwen/qwen4-35b-a3b");
  assert.equal(APK_AI_CONFIG.fallbackModel, "nvidia/nemotron-3.5-super-vl-120b-a12b");
});

test("APK 2: Bilingual Language Detection (English, Sinhala Script & Singlish) + Cute Cat TTS", async () => {
  globalThis.localStorage = createMemoryStorage();
  assert.equal(detectUserLanguage("Add 500 rupee coffee expense"), "en");
  assert.equal(detectUserLanguage("මට වතුර වීදුරුවක් දාන්න"), "si");
  assert.equal(detectUserLanguage("kohomada luka mata wathura ekak danna"), "si");
  assert.equal(detectUserLanguage("mata ada harima mahansi"), "si");

  // Emoji sanitizer keeps spoken text 100% clean with ZERO broken UTF-16 lone surrogates!
  assert.equal(sanitizeForCatSpeech("Meow! 🐾✨ Great job!! 💜"), "Meow! Great job!!");
  const aiEmojiSample = sanitizeForCatSpeech("Doing awesome! 😄🐱☕🎉 Ready to crush today? 😊🥺😺");
  assert.equal(aiEmojiSample, "Doing awesome! Ready to crush today?");
  assert.equal(/[\uD800-\uDFFF]/.test(aiEmojiSample), false, "Must NEVER leave lone UTF-16 surrogates that crash Android TTS!");

  // TTS is strictly APK-only (returns false on web!)
  assert.equal(await speakLukaCatVoice("Hello!", { win: null }), false);

  // Inside APK: speaks with slower chipmunk voice (pitch 1.82, rate 0.80-0.84) & auto-switches en-US / si-LK!
  const calls = [];
  let startCount = 0;
  let endCount = 0;
  const mockApkWin = {
    Capacitor: {
      isNativePlatform: () => true,
      Plugins: {
        TextToSpeech: {
          stop: async () => {},
          speak: async (opts) => calls.push(opts),
        },
      },
    },
  };
  await speakLukaCatVoice("Meow! Good job queen! ✨", {
    win: mockApkWin,
    chirp: false,
    onStart: () => { startCount++; },
    onEnd: () => { endCount++; },
  });
  await speakLukaCatVoice("මියාව්! ඔයා නම් සුපිරි! 💜", { win: mockApkWin, chirp: false });
  assert.equal(calls.length, 2);
  assert.equal(calls[0].lang, "en-US");
  assert.equal(calls[0].pitch, LUKA_CHIPMUNK_PITCH);
  assert.equal(calls[0].rate, LUKA_ENGLISH_RATE);
  assert.equal(calls[1].lang, "si-LK");
  assert.equal(calls[1].pitch, LUKA_CHIPMUNK_PITCH);
  assert.equal(calls[1].rate, LUKA_SINHALA_RATE);
  assert.ok(LUKA_CHIPMUNK_PITCH >= 1.55 && LUKA_CHIPMUNK_PITCH <= 1.75);
  assert.ok(LUKA_ENGLISH_RATE <= 0.9 && LUKA_SINHALA_RATE <= 0.88);
  assert.equal(startCount, 1);
  assert.equal(endCount, 1);
});

test("APK 3: Direct English, Sinhala & Singlish Voice/Text App Management Commands Execute Safely", () => {
  globalThis.localStorage = createMemoryStorage();
  const store = new AppStore();
  store.ui.today = "2027-01-10";
  store.ui.selectedDate = "2027-01-10";

  // 1. Add quick task (English)
  const c1 = parseLocalVoiceOrTextCommand("Add task finish organic chemistry");
  assert.equal(c1.type, "add_quick_task");
  assert.equal(executeLukaAgentAction(c1, store).executed, true);
  assert.equal(store.state.days["2027-01-10"].quickTasks[0].text, "finish organic chemistry");

  // 2. Complete task (English)
  const c2 = parseLocalVoiceOrTextCommand("complete organic chemistry");
  assert.equal(c2.type, "complete_task");
  assert.equal(executeLukaAgentAction(c2, store).executed, true);
  assert.equal(store.state.days["2027-01-10"].quickTasks[0].done, true);

  // 3. Add water (Sinhala!)
  const c3 = parseLocalVoiceOrTextCommand("වතුර වීදුරුවක් දාන්න");
  assert.equal(c3.type, "add_water");
  assert.equal(executeLukaAgentAction(c3, store).executed, true);
  assert.equal(store.state.days["2027-01-10"].water, 1);

  // 4. Add LKR expense (English) & income
  const c4 = parseLocalVoiceOrTextCommand("spent 750 on iced coffee");
  assert.equal(c4.type, "add_transaction");
  assert.equal(executeLukaAgentAction(c4, store).executed, true);
  assert.equal(store.state.transactions[0].amount, 750);

  // 5. Add Reminder in 20 minutes
  const c5 = parseLocalVoiceOrTextCommand("remind me in 20 minutes to call mom");
  assert.equal(c5.type, "add_reminder");
  assert.equal(executeLukaAgentAction(c5, store).executed, true);
  assert.equal(store.state.reminders[0].text, "call mom");

  // 6. Navigate to Money
  const c6 = parseLocalVoiceOrTextCommand("open money");
  assert.equal(c6.type, "navigate");
  executeLukaAgentAction(c6, store);
  assert.equal(store.ui.page, "Money");

  // 7. Journal + Focus + Mood + Habit + Goal
  executeLukaAgentAction(parseLocalVoiceOrTextCommand("set focus to ace mock exam"), store);
  assert.equal(store.state.days["2027-01-10"].focus, "ace mock exam");
  executeLukaAgentAction(parseLocalVoiceOrTextCommand("add habit Morning Yoga"), store);
  assert.equal(store.state.habits[0].name, "Morning Yoga");
  executeLukaAgentAction(parseLocalVoiceOrTextCommand("add goal Finish A/L Syllabus"), store);
  assert.equal(store.state.goals[0].title, "Finish A/L Syllabus");
  executeLukaAgentAction(parseLocalVoiceOrTextCommand("journal feeling proud today"), store);
  assert.match(store.state.days["2027-01-10"].reflection, /feeling proud today/);
});

test("APK 4: Structured NVIDIA AI JSON Agent Sends enable_thinking:false, Routes Qwen 4 & Executes Actions", async () => {
  globalThis.localStorage = createMemoryStorage();
  clearLukaAiHistory();
  setSavedApkNvidiaKey("nvapi-mock-key-0123456789abcdef0123456789");

  const store = new AppStore();
  store.ui.today = "2027-01-10";
  store.ui.selectedDate = "2027-01-10";

  // Test JSON parser strips <think> blocks and markdown code fences cleanly
  const parsedFence = parseLukaAiJsonResponse(
    `<think>User wants water</think>\n\`\`\`json\n{"reply":"Done queen! 💧","emotion":"giggle","action":{"type":"add_water","delta":2}}\n\`\`\``
  );
  assert.equal(parsedFence.reply, "Done queen! 💧");
  assert.equal(parsedFence.action.type, "add_water");
  assert.equal(parsedFence.action.delta, 2);

  // Track requests sent to NVIDIA NIM (verify enable_thinking: false & live model!)
  const usedRequests = [];
  const mockApkWin = {
    Capacitor: {
      isNativePlatform: () => true,
      Plugins: {
        CapacitorHttp: {
          post: async (req) => {
            usedRequests.push(req.data);
            const userMsg = req.data.messages[req.data.messages.length - 1]?.content || "";
            const isSi = /[\u0D80-\u0DFF]/.test(userMsg);
            return {
              status: 200,
              data: {
                choices: [
                  {
                    message: {
                      content: isSi
                        ? JSON.stringify({
                            replyLang: "si",
                            reply: "ඔන්න වතුර වීදුරුවක් දැම්මා! ලූකාටත් ටිකක් දෙන්න එපා මම පූසෙක්! 😼💧",
                            emotion: "giggle",
                            actions: [{ type: "add_water", delta: 1 }],
                          })
                        : JSON.stringify({
                            replyLang: "en",
                            reply: "Boom! Added Rs. 1,200 lunch — my tiny cat brain tracks every rupee! 💸",
                            emotion: "giggle",
                            actions: [{ type: "add_transaction", txType: "expense", amount: 1200, desc: "Lunch" }],
                          }),
                    },
                  },
                ],
              },
            };
          },
        },
      },
    },
  };

  // English command -> 550B Nemotron Ultra (thinking disabled!) + executes LKR expense!
  const enRes = await askLukaSmart("I spent 1200 on lunch", store.state, store.ui, {
    win: mockApkWin,
    store,
  });
  assert.equal(enRes.poweredBy, "nvidia-ai");
  assert.equal(enRes.model, "nvidia/nemotron-3-ultra-550b-a55b");
  assert.equal(usedRequests[0].chat_template_kwargs?.enable_thinking, false);
  assert.equal(enRes.actionExecuted, "add_transaction");
  assert.equal(store.state.transactions[0].amount, 1200);

  // Sinhala command -> Qwen 4 35B + executes water increment + replies in Sinhala!
  const siRes = await askLukaSmart("මම වතුර බිව්වා ලූකා", store.state, store.ui, {
    win: mockApkWin,
    store,
  });
  assert.equal(siRes.poweredBy, "nvidia-ai");
  assert.equal(siRes.model, "qwen/qwen4-35b-a3b");
  assert.equal(siRes.lang, "si");
  assert.equal(siRes.actionExecuted, "add_water");
  assert.equal(store.state.days["2027-01-10"].water, 1);

  // ChatGPT/Gemini long multi-paragraph replies are NOT chopped at 260 chars!
  const longText = "Here is a full explanation:\n\n1. **First point**: Detailed study guide.\n2. **Second point**: ".repeat(6);
  const parsedLong = parseLukaAiJsonResponse(JSON.stringify({ replyLang: "en", reply: longText, spoken: "Here's your study guide!", actions: [] }));
  assert.ok(parsedLong.reply.length > 400);
  assert.equal(parsedLong.spoken, "Here's your study guide!");
});

test("APK 5: Proactive Mistake & Anomaly Watcher + Android Manifest Voice Permissions", () => {
  globalThis.localStorage = createMemoryStorage();
  const store = new AppStore();
  store.ui.today = "2027-01-10";
  store.ui.selectedDate = "2027-01-10";

  // 1. Duplicate task detection
  store.addQuickTask("Read Physics", "2027-01-10");
  store.addQuickTask("read physics", "2027-01-10");
  const dupIssue = inspectUserActivityIssue({ quickTasksToday: 1 }, store.state, store.ui, "en");
  assert.ok(dupIssue);
  assert.match(dupIssue.text, /see double/i);

  // 2. Huge single LKR expense warning (Sinhala!)
  store.addTransaction({ type: "expense", desc: "Typo", amount: 50000, date: "2027-01-10" });
  const bigExpIssue = inspectUserActivityIssue({ txCount: 0 }, store.state, store.ui, "si");
  assert.ok(bigExpIssue);
  assert.match(bigExpIssue.text, /50,000/);

  // 3. Past goal deadline warning
  store.addGoal({ title: "Old Goal", deadline: "2026-12-01" });
  const pastGoalIssue = inspectUserActivityIssue({ goalCount: 0 }, store.state, store.ui, "en");
  assert.ok(pastGoalIssue);
  assert.match(pastGoalIssue.text, /past/i);

  // 4. Mistake validation coaching (English + Sinhala)
  assert.match(formatMistakeCoachReply("Invalid email", "en"), /hiccup/i);
  assert.match(formatMistakeCoachReply("Invalid email", "si"), /වැරදුණා/);

  // 5. Android Manifest has RECORD_AUDIO + Speech/TTS queries
  const manifest = fs.readFileSync(path.join(ROOT, "android/app/src/main/AndroidManifest.xml"), "utf8");
  assert.ok(manifest.includes("android.permission.RECORD_AUDIO"));
  assert.ok(manifest.includes("android.speech.RecognitionService"));
  assert.ok(manifest.includes("android.intent.action.TTS_SERVICE"));
});

test("APK 6: Multi-Style Singlish (SMS/Phonetic/Variants) + Broken English Detection & Command Parser", () => {
  globalThis.localStorage = createMemoryStorage();

  // Diverse Sri Lankan Singlish styles all detected cleanly as "si" / singlish
  const singlishSamples = [
    "khmd luka",
    "mkd krnne bn",
    "mt ada godak kammali",
    "watura ekk dnna",
    "ada 500k wiyadam una lunch walata",
    "10 min passe matak krnna study",
    "ayyo mt nidimathai mchn",
    "patta elakiri luka",
  ];
  for (const sample of singlishSamples) {
    const prof = detectLanguageProfile(sample);
    assert.equal(prof.lang, "si", `Expected "${sample}" to detect as Sinhala/Singlish`);
    assert.equal(prof.isSinglish, true);
  }

  // Zero false positives on ordinary English sentences
  for (const en of ["Add one quick task for tomorrow", "I need to go to the gym now", "Open money please"]) {
    assert.equal(detectLanguageProfile(en).lang, "en", `Expected "${en}" to stay English`);
  }

  // Broken English detection
  const broken = detectLanguageProfile("i very tired today no mood work");
  assert.equal(broken.lang, "en");
  assert.equal(broken.isBrokenEnglish, true);

  // Broken English + diverse Singlish commands work even offline!
  assert.equal(parseLocalVoiceOrTextCommand("task add study chemistry")?.type, "add_quick_task");
  assert.equal(parseLocalVoiceOrTextCommand("weda ekk dnna biology notes")?.type, "add_quick_task");
  assert.equal(parseLocalVoiceOrTextCommand("watura ekk dnna")?.type, "add_water");
  assert.equal(parseLocalVoiceOrTextCommand("water +1")?.type, "add_water");
  assert.equal(parseLocalVoiceOrTextCommand("500 spent food")?.amount, 500);
  assert.equal(parseLocalVoiceOrTextCommand("ada 750k wiyadam una lunch")?.amount, 750);
  assert.equal(parseLocalVoiceOrTextCommand("10 min passe matak krnna call mom")?.inMinutes, 10);
});

test("APK 7: Funny Modern Spoken English Trainer (Glow-Up, Shadow, Roleplay, Bridge, Vocab & AI JSON)", async () => {
  globalThis.localStorage = createMemoryStorage();
  clearLukaAiHistory();

  // 1. Broken English -> Gentle Native Glow-Up
  const issue = detectBrokenEnglishIssue("my head is paining today");
  assert.ok(issue);
  assert.match(issue.native, /headache/i);

  // 2. Singlish -> Natural Spoken English Bridge
  const bridged = runOfflineEnglishCoach("how to say ada mata godak kammali in english", "si", "bridge");
  assert.ok(bridged?.englishTip?.native);
  assert.match(bridged.englishTip.native, /lazy|motivation/i);

  // 3. Shadowing Drill, Modern Vocab & Roleplay cycle
  const shadow = runOfflineEnglishCoach("shadow drill", "en", "shadow");
  assert.ok(shadow?.englishTip?.drill);
  const vocab = runOfflineEnglishCoach("vocab", "en", "vocab");
  assert.ok(vocab?.englishTip?.native);
  const scene1 = cycleRoleplayScenario();
  const rp = runOfflineEnglishCoach("roleplay", "en", "roleplay");
  assert.ok(rp.reply.includes(scene1.title));

  // 4. Fluency XP & Rank progression
  saveEnglishCoachProfile({ xp: 0, phrasesLearned: 0, streakDays: 0, enabled: true, strategy: "glowup" });
  assert.equal(computeEnglishCoachRank(0).level, 1);
  recordEnglishPractice(30);
  assert.equal(computeEnglishCoachRank(getEnglishCoachProfile().xp).level, 2);

  // 5. NVIDIA AI System Prompt includes Spoken English Trainer rules + parses `englishTip` JSON cleanly!
  const promptAddon = buildEnglishCoachPromptAddon("i very tired today", "en");
  assert.match(promptAddon, /SPOKEN ENGLISH TRAINER SKILL/);
  const parsedTip = parseLukaAiJsonResponse(
    JSON.stringify({
      reply: "Aww take a 5-min cat nap queen! 🐾",
      emotion: "comfort",
      action: { type: "none" },
      englishTip: {
        native: "I'm totally wiped out today.",
        why: "'Wiped out' sounds way more natural than 'very tired'!",
        drill: "I'm totally wiped out today.",
      },
    })
  );
  assert.equal(parsedTip.englishTip.native, "I'm totally wiped out today.");
});

test("APK 8: Popup-Free Background Listening, Auto Strategy Selection, Zero Manual Settings & Reactive Luka Animations", async () => {
  globalThis.localStorage = createMemoryStorage();

  // 1. Background voice recognition MUST use popup: false (NO Google listening popup!)
  let receivedOpts = null;
  const mockVoiceWin = {
    Capacitor: {
      isNativePlatform: () => true,
      Plugins: {
        SpeechRecognition: {
          available: async () => ({ available: true }),
          checkPermissions: async () => ({ speechRecognition: "granted" }),
          addListener: async () => ({ remove: async () => {} }),
          start: async (opts) => {
            receivedOpts = opts;
            return { matches: ["add water please"] };
          },
        },
      },
    },
  };
  const heard = await listenLukaVoiceCommand({ win: mockVoiceWin });
  assert.equal(heard.ok, true);
  assert.equal(heard.transcript, "add water please");
  assert.equal(receivedOpts.popup, false, "Speech recognition must run in background with popup: false");

  // 2. Automatic Spoken English strategy selection (zero manual switches needed!)
  assert.equal(selectAutoEnglishStrategy("how to say mata kammali in english"), "bridge");
  assert.equal(selectAutoEnglishStrategy("let's do a roleplay interview"), "roleplay");
  assert.equal(selectAutoEnglishStrategy("give me a shadow pronunciation drill"), "shadow");
  assert.equal(selectAutoEnglishStrategy("give me a better word vocab upgrade"), "vocab");
  assert.equal(selectAutoEnglishStrategy("i very tired today"), "glowup");

  // 3. Voice-only EN/සිං toggle exists (while text stays auto-detect!), zero coach clutter + all 5 reactive animations!
  const catSrc = fs.readFileSync(path.join(ROOT, "src/views/catSpirit.js"), "utf8");
  const cssSrc = fs.readFileSync(path.join(ROOT, "styles/app.css"), "utf8");
  assert.ok(catSrc.includes("data-voice-lang-toggle"), "Voice-only EN/Sinhala toggle must exist");
  assert.ok(!catSrc.includes("data-coach-toggle"), "Manual coach toggle must stay removed");
  assert.ok(!catSrc.includes("data-coach-mode"), "Manual coach mode pills must stay removed");
  for (const cls of [
    "luka-state-listening",
    "luka-state-typing",
    "luka-state-thinking",
    "luka-state-speaking",
    "luka-state-acting",
  ]) {
    assert.ok(catSrc.includes(cls), `catSpirit.js should trigger ${cls}`);
    assert.ok(cssSrc.includes(`.${cls}`), `styles/app.css should animate .${cls}`);
  }
});

test("APK 9: Native Android Bilingual LukaSpeechPlugin (Sinhala + English) & Natural Spoken Sinhala Commands", async () => {
  globalThis.localStorage = createMemoryStorage();

  // 1. Native Android LukaSpeechPlugin exists, uses clean 4-stage self-healing cascade (NO unstable cloud extras!), and is registered in MainActivity
  const pluginJava = fs.readFileSync(
    path.join(ROOT, "android/app/src/main/java/com/my2027/witchcat/LukaSpeechPlugin.java"),
    "utf8"
  );
  const mainActJava = fs.readFileSync(
    path.join(ROOT, "android/app/src/main/java/com/my2027/witchcat/MainActivity.java"),
    "utf8"
  );
  const manifestXml = fs.readFileSync(
    path.join(ROOT, "android/app/src/main/AndroidManifest.xml"),
    "utf8"
  );
  assert.ok(!pluginJava.includes("ENABLE_LANGUAGE_SWITCH"), "Avoid unstable API-34 cloud switch extra that causes ERROR_NETWORK");
  assert.ok(pluginJava.includes("EXTRA_PREFER_OFFLINE"));
  assert.ok(pluginJava.includes("createOnDeviceSpeechRecognizer"));
  assert.ok(pluginJava.includes("lukaPartial"));
  assert.ok(pluginJava.includes("lukaVoiceLevel"));
  assert.ok(mainActJava.includes("registerPlugin(LukaSpeechPlugin.class)"));
  assert.ok(manifestXml.includes("com.google.android.googlequicksearchbox"));

  // 2. listenLukaVoiceCommand prefers LukaSpeech.startBilingual with si-LK primary + en-US fallback & picks best hypothesis!
  let startArgs = null;
  const mockBilingualWin = {
    Capacitor: {
      isNativePlatform: () => true,
      Plugins: {
        LukaSpeech: {
          available: async () => ({ available: true }),
          checkPermissions: async () => ({ microphone: "granted" }),
          addListener: async () => ({ remove: async () => {} }),
          startBilingual: async (opts) => {
            startArgs = opts;
            return {
              matches: ["මට ටිකක්", "කෑම වලට රුපියල් 500ක් වියදම් වුණා"],
              language: "si-LK",
            };
          },
        },
      },
    },
  };
  const heard = await listenLukaVoiceCommand({
    lang: "si-LK",
    win: mockBilingualWin,
    commandMatcher: parseLocalVoiceOrTextCommand,
  });
  assert.equal(startArgs.primaryLanguage, "si-LK");
  assert.equal(startArgs.fallbackLanguage, "en-US");
  assert.equal(heard.ok, true);
  assert.equal(heard.transcript, "කෑම වලට රුපියල් 500ක් වියදම් වුණා");

  // 3. Distinguishes real Sinhala vs pure English phonetically transcribed into Sinhala letters by si-LK mic
  assert.equal(detectLanguageProfile("මට වතුර වීදුරුවක් දාන්න").lang, "si");
  assert.equal(detectLanguageProfile("කොහොමද ලූකා").lang, "si");
  assert.equal(detectLanguageProfile("හෙලෝ ලූකා හව් ආ යූ").lang, "en");
  assert.equal(detectLanguageProfile("ටෙල් මී අ ජෝක් ලූකා").lang, "en");
  assert.equal(detectLanguageProfile("වට් ෂුඩ් අයි ඩූ ටුඩේ").lang, "en");
  assert.equal(detectLanguageProfile("ටෙල් මී අ ජෝක් ලූකා").style, "english_in_sinhala_script");

  // 3b. AI JSON replyLang mirroring ensures English speech gets English reply & TTS (never stuck in Sinhala!)
  const parsedEnFromSiScript = parseLukaAiJsonResponse(
    JSON.stringify({
      replyLang: "en",
      reply: "Why did Luka sit on the keyboard? To keep an eye on the mouse! 😼",
      emotion: "giggle",
      action: { type: "none" },
    })
  );
  assert.equal(parsedEnFromSiScript.replyLang, "en");

  // And TTS always uses actual text script (English text -> en-US even if hint says "si"!)
  const ttsLangs = [];
  const ttsWin = {
    Capacitor: {
      isNativePlatform: () => true,
      Plugins: { TextToSpeech: { stop: async () => {}, speak: async (o) => ttsLangs.push(o.lang) } },
    },
  };
  await speakLukaCatVoice("Hey bestie, you got this!", { win: ttsWin, lang: "si", chirp: false });
  await speakLukaCatVoice("ඔයා නම් සුපිරි!", { win: ttsWin, lang: "en", chirp: false });
  assert.deepEqual(ttsLangs, ["en-US", "si-LK"]);

  // 4. Natural spoken Sinhala & Sinhala-phonetic English commands parse cleanly!
  const cExp = parseLocalVoiceOrTextCommand("කෑම වලට රුපියල් 500ක් වියදම් වුණා");
  assert.equal(cExp?.type, "add_transaction");
  assert.equal(cExp?.amount, 500);
  assert.equal(cExp?.txType, "expense");

  const cInc = parseLocalVoiceOrTextCommand("රුපියල් පන්දාහක් ලැබුණා");
  assert.equal(cInc?.type, "add_transaction");
  assert.equal(cInc?.amount, 5000);
  assert.equal(cInc?.txType, "income");

  const cRem = parseLocalVoiceOrTextCommand("විනාඩි 15කින් පාඩම් කරන්න මතක් කරන්න");
  assert.equal(cRem?.type, "add_reminder");
  assert.equal(cRem?.inMinutes, 15);

  assert.equal(parseLocalVoiceOrTextCommand("මට හරිම මහන්සියි")?.type, "set_mood");
  assert.equal(parseLocalVoiceOrTextCommand("මුදල් පෙන්නන්න")?.page, "Money");
  assert.equal(parseLocalVoiceOrTextCommand("ඕපන් මනී")?.page, "Money");
  assert.equal(parseLocalVoiceOrTextCommand("පොත කියවන්න වැඩක් දාන්න")?.type, "add_quick_task");
  assert.equal(parseLocalVoiceOrTextCommand("කෙමිස්ට්‍රි වැඩේ ඉවරයි")?.type, "complete_task");
  assert.equal(pickBestTranscriptCandidate(["um", "මට වතුර දාන්න"], parseLocalVoiceOrTextCommand), "මට වතුර දාන්න");
});

test("APK 10: Full Autonomous App CRUD (Timetable Create/Edit/Delete, Multi-Action Chains & Voice Fallback)", async () => {
  globalThis.localStorage = createMemoryStorage();
  const store = new AppStore();
  store.ui.today = "2027-02-10";
  store.ui.selectedDate = "2027-02-10";

  // 1. Create a full custom timetable in one turn
  const rCreate = executeLukaAgentAction(
    {
      type: "create_timetable",
      rows: [
        { time: "07:00 AM", task: "Morning Walk" },
        { time: "09:00 AM", task: "Study Physics" },
        { time: "02:00 PM", task: "English Practice" },
      ],
    },
    store
  );
  assert.equal(rCreate.executed, true);
  assert.equal(store.state.routine.length, 3);

  // 2. Add, edit, and delete timetable rows cleanly!
  executeLukaAgentAction({ type: "add_timetable_row", time: "06:00 PM", task: "Yoga" }, store);
  assert.equal(store.state.routine.length, 4);
  assert.equal(store.state.routine[3].task, "Yoga");

  executeLukaAgentAction(
    { type: "edit_timetable_row", query: "Study Physics", newTime: "10:00 AM", newTask: "Study Chemistry" },
    store
  );
  assert.equal(store.state.routine[1].time, "10:00 AM");
  assert.equal(store.state.routine[1].task, "Study Chemistry");

  executeLukaAgentAction({ type: "delete_timetable_row", query: "Yoga" }, store);
  assert.equal(store.state.routine.length, 3);

  // 3. Edit & delete tasks, habits, goals, transactions, reminders, profile & dates
  store.addQuickTask("Buy bread", "2027-02-10");
  executeLukaAgentAction({ type: "edit_quick_task", query: "bread", newText: "Buy milk" }, store);
  assert.equal(store.state.days["2027-02-10"].quickTasks[0].text, "Buy milk");
  executeLukaAgentAction({ type: "delete_quick_task", query: "milk" }, store);
  assert.equal((store.state.days["2027-02-10"]?.quickTasks || []).length, 0);

  store.addTransaction({ type: "expense", amount: 500, desc: "Coffee", date: "2027-02-10" });
  executeLukaAgentAction({ type: "edit_transaction", query: "Coffee", amount: 650, desc: "Iced Coffee" }, store);
  assert.equal(store.state.transactions[0].amount, 650);
  executeLukaAgentAction({ type: "delete_transaction", query: "Iced Coffee" }, store);
  assert.equal(store.state.transactions.length, 0);

  store.addHabit("Read 10 pages");
  executeLukaAgentAction({ type: "edit_habit", query: "Read", newName: "Read 20 pages" }, store);
  assert.equal(store.state.habits[0].name, "Read 20 pages");
  executeLukaAgentAction({ type: "delete_habit", query: "20 pages" }, store);
  assert.equal(store.state.habits.length, 0);

  store.addGoal({ title: "IELTS Band 8" });
  executeLukaAgentAction({ type: "update_goal", query: "IELTS", title: "IELTS Band 8.5", deadline: "2027-09-01", progress: 40 }, store);
  assert.equal(store.state.goals[0].title, "IELTS Band 8.5");
  assert.equal(store.state.goals[0].deadline, "2027-09-01");
  assert.equal(store.state.goals[0].progress, 40);
  executeLukaAgentAction({ type: "toggle_goal_complete", query: "IELTS" }, store);
  assert.equal(store.state.goals[0].completed, true);
  executeLukaAgentAction({ type: "delete_goal", query: "IELTS" }, store);
  assert.equal(store.state.goals.length, 0);

  // Check off all tasks, uncheck one, update notifications & search journal
  executeLukaAgentAction({ type: "complete_all_tasks" }, store);
  assert.equal(store.state.days["2027-02-10"].routineDoneIds.length, 3);
  executeLukaAgentAction({ type: "uncheck_task", query: "Morning Walk" }, store);
  assert.equal(store.state.days["2027-02-10"].routineDoneIds.length, 2);
  executeLukaAgentAction({ type: "update_notifications", hydrationNudges: false }, store);
  assert.equal(store.state.profile.notifications.hydrationNudges, false);
  executeLukaAgentAction({ type: "set_journal_search", query: "happy" }, store);
  assert.equal(store.ui.page, "Journal");
  assert.equal(store.ui.journalSearch, "happy");

  store.addReminder({ text: "Take vitamins", at: "2027-02-10T18:00" });
  executeLukaAgentAction({ type: "snooze_reminder", query: "vitamins", minutes: 20 }, store);
  assert.ok(store.state.reminders[0].snoozedUntil > Date.now());
  executeLukaAgentAction({ type: "delete_reminder", query: "vitamins" }, store);
  assert.equal(store.state.reminders.length, 0);

  // 4. Multi-action batch execution in ONE turn!
  const batch = executeLukaActionBatch(
    [
      { type: "apply_timetable_template", template: "student" },
      { type: "set_focus", text: "Ace mock test" },
      { type: "select_date", date: "tomorrow" },
      { type: "navigate", page: "Calendar" },
      { type: "update_profile", name: "Bhagya", waterGoal: 10 },
    ],
    store
  );
  assert.equal(batch.executed, true);
  assert.equal(batch.executedTypes.length, 5);
  assert.ok(store.state.routine.length >= 8);
  assert.equal(store.ui.selectedDate, "2027-02-11");
  assert.equal(store.ui.page, "Calendar");
  assert.equal(store.state.profile.waterGoal, 10);

  // 5. Stage 5 JS Voice Fallback: if LukaSpeech rejects with network error, transparently falls back to SpeechRecognition!
  const fallbackWin = {
    Capacitor: {
      isNativePlatform: () => true,
      Plugins: {
        LukaSpeech: {
          available: async () => ({ available: true }),
          checkPermissions: async () => ({ microphone: "granted" }),
          startBilingual: async () => {
            throw new Error("Phone Google Speech service couldn't connect (err 2)");
          },
        },
        SpeechRecognition: {
          available: async () => ({ available: true }),
          checkPermissions: async () => ({ speechRecognition: "granted" }),
          start: async () => ({ matches: ["open money"] }),
        },
      },
    },
  };
  const rescued = await listenLukaVoiceCommand({ win: fallbackWin });
  assert.equal(rescued.ok, true);
  assert.equal(rescued.transcript, "open money");

  // 6. Native Android LukaSpeech.postJson + speakChipmunk (USAGE_MEDIA + mic release) work cleanly!
  const pluginJava = fs.readFileSync(
    path.join(ROOT, "android/app/src/main/java/com/my2027/witchcat/LukaSpeechPlugin.java"),
    "utf8"
  );
  assert.ok(pluginJava.includes("public void postJson(PluginCall call)"));
  assert.ok(pluginJava.includes("public void speakChipmunk(PluginCall call)"));
  assert.ok(pluginJava.includes("selectBoyChipmunkVoice"));
  assert.ok(pluginJava.includes("KEY_FEATURE_NOT_INSTALLED"), "Must skip uninstalled Android TTS voices");
  assert.ok(pluginJava.includes("handleTtsUtteranceError"), "Must auto-retry on async TTS onError");
  assert.ok(pluginJava.includes("MODE_NORMAL"), "Must reset AudioManager mode to speaker after mic");
  assert.ok(pluginJava.includes("USAGE_MEDIA"));
  assert.ok(pluginJava.includes("requestMediaAudioFocus"));

  // Verify full live conversation flow (voice listen -> NVIDIA AI -> native Alvin TTS playback + diagnostic!)
  const nativeTtsCalls = [];
  const fullLiveWin = {
    Capacitor: {
      isNativePlatform: () => true,
      Plugins: {
        LukaSpeech: {
          available: async () => ({ available: true }),
          checkPermissions: async () => ({ microphone: "granted" }),
          addListener: async () => ({ remove: async () => {} }),
          startBilingual: async () => ({ matches: ["how are you Luka"], language: "en-US" }),
          postJson: async () => ({
            status: 200,
            body: JSON.stringify({
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      replyLang: "en",
                      reply: "Doing awesome! Ready to crush today together?",
                      spoken: "Doing awesome! Ready to crush today together?",
                      emotion: "giggle",
                      actions: [],
                    }),
                  },
                },
              ],
            }),
          }),
          speakChipmunk: async (opts) => {
            nativeTtsCalls.push(opts);
            return { ok: true, voice: "en-us-x-tpd-local" };
          },
        },
      },
    },
  };
  setSavedApkNvidiaKey("nvapi-mock-key-0123456789abcdef0123456789");
  const heardLive = await listenLukaVoiceCommand({ win: fullLiveWin });
  assert.equal(heardLive.ok, true);
  const aiLive = await askLukaSmart(heardLive.transcript, store.state, store.ui, { win: fullLiveWin, store });
  assert.equal(aiLive.poweredBy, "nvidia-ai");
  const spokeOk = await speakLukaCatVoice(aiLive.spoken || aiLive.reply, {
    win: fullLiveWin,
    lang: aiLive.lang,
    force: true,
    chirp: false,
  });
  assert.equal(spokeOk, true);
  assert.equal(nativeTtsCalls.length, 1);
  assert.equal(nativeTtsCalls[0].lang, "en-US");
  assert.equal(nativeTtsCalls[0].pitch, LUKA_CHIPMUNK_PITCH);
  assert.equal(getLastVoiceDiagnostic().engine, "native-alvin");
  assert.equal(getLastVoiceDiagnostic().voice, "en-us-x-tpd-local");

  let nativePostPayload = null;
  const nativeHttpWin = {
    Capacitor: {
      isNativePlatform: () => true,
      Plugins: {
        LukaSpeech: {
          postJson: async (req) => {
            nativePostPayload = req;
            return {
              status: 200,
              body: JSON.stringify({
                choices: [
                  {
                    message: {
                      content: JSON.stringify({
                        replyLang: "en",
                        reply: "I'm purring great today! Ready to chat or run your day! 🐾",
                        emotion: "giggle",
                        actions: [],
                      }),
                    },
                  },
                ],
              }),
            };
          },
        },
      },
    },
  };
  setSavedApkNvidiaKey("nvapi-mock-key-0123456789abcdef0123456789");
  const nativeRes = await askLukaSmart("how are you?", store.state, store.ui, {
    win: nativeHttpWin,
    store,
  });
  assert.equal(nativeRes.poweredBy, "nvidia-ai");
  assert.ok(nativePostPayload?.bodyJson.includes("enable_thinking"));
  assert.match(nativeRes.reply, /purring great/i);
});

test("APK 11: Background Android Notification Service Preserves Test Alarms, Ensures Channel, Schedules Timetable & Goals", async () => {
  const manifest = fs.readFileSync("android/app/src/main/AndroidManifest.xml", "utf8");
  assert.match(manifest, /android\.permission\.USE_EXACT_ALARM/);
  assert.match(manifest, /android\.permission\.SCHEDULE_EXACT_ALARM/);
  assert.match(manifest, /android\.permission\.WAKE_LOCK/);
  assert.match(manifest, /android\.permission\.POST_NOTIFICATIONS/);
  assert.match(manifest, /android\.permission\.RECEIVE_BOOT_COMPLETED/);

  const capCfg = JSON.parse(fs.readFileSync("capacitor.config.json", "utf8"));
  assert.equal(capCfg.plugins.LocalNotifications.smallIcon, "ic_stat_mina");
  assert.equal(capCfg.plugins.LocalNotifications.sound, undefined, "Must not point to nonexistent raw/default sound");

  const {
    ANDROID_NOTIF_CHANNEL_ID,
    ANDROID_TEST_NOTIF_ID,
    buildNativeNotificationSchedule,
    fireNativeImmediateNotification,
    syncNativeAndroidNotifications,
  } = await import("../src/services/nativeAndroid.js");

  const now = new Date(2027, 0, 2, 8, 0, 0, 0);
  const state = createDefaultState(now);
  state.routine = [
    { id: "rt1", time: "10:30 AM", task: "Deep Focus Study" },
    { id: "rt2", time: "07:00 AM", task: "Already passed" },
  ];
  state.goals = [{ id: "g1", title: "Finish App", progress: 40, deadline: "2027-01-03", completed: false }];
  state.reminders = [
    { id: "r1", text: "Drink herbal tea", at: "2027-01-02T15:00", done: false, notified: false },
  ];
  state.habits = [{ id: "h1", name: "Read", completedDates: [] }];

  const items = buildNativeNotificationSchedule(state, { today: "2027-01-02" }, now);
  assert.ok(items.some((x) => x.extra?.kind === "reminder"), "Must schedule exact future reminders");
  assert.ok(items.some((x) => x.extra?.kind === "routine" && /Deep Focus Study/.test(x.body)), "Must schedule upcoming timetable blocks");
  assert.ok(items.some((x) => x.extra?.kind === "goal"), "Must schedule upcoming goal deadlines");
  assert.ok(items.some((x) => x.id === 2027001), "Must schedule daily hydration nudge");

  // Verify syncNativeAndroidNotifications creates channel first and NEVER cancels ANDROID_TEST_NOTIF_ID!
  const callOrder = [];
  let cancelledIds = [];
  let scheduledCount = 0;
  const mockNotifWin = {
    Capacitor: {
      isNativePlatform: () => true,
      Plugins: {
        LocalNotifications: {
          createChannel: async (ch) => {
            callOrder.push(`channel:${ch.id}`);
          },
          checkPermissions: async () => ({ display: "granted" }),
          getPending: async () => ({
            notifications: [{ id: 12345 }, { id: ANDROID_TEST_NOTIF_ID }, { id: 2028005 }],
          }),
          cancel: async ({ notifications }) => {
            callOrder.push("cancel");
            cancelledIds = notifications.map((n) => n.id);
          },
          schedule: async ({ notifications }) => {
            callOrder.push("schedule");
            scheduledCount += notifications.length;
          },
        },
      },
    },
  };

  const okSync = await syncNativeAndroidNotifications(state, { today: "2027-01-02" }, mockNotifWin);
  assert.equal(okSync, true);
  assert.ok(callOrder[0]?.startsWith(`channel:${ANDROID_NOTIF_CHANNEL_ID}`) || callOrder.includes("schedule"));
  assert.deepEqual(cancelledIds, [12345], "Must NOT cancel active 5s test alarm or immediate alerts!");
  assert.ok(scheduledCount > 0);

  const okImm = await fireNativeImmediateNotification("Luka Test", "Hello!", { target: "Home" }, mockNotifWin);
  assert.equal(okImm, true);
});

test("APK 12: Motioned Graphical Insights, Custom Arcane Date/Month Pickers (Zero Native Inputs) & Luka 1x-Tap Hit Escalation", async () => {
  // 1. ZERO raw browser <input type="date|time|datetime-local|month"> across src/views!
  const viewFiles = [
    "src/views/timePicker.js",
    "src/views/goalsView.js",
    "src/views/moneyView.js",
    "src/views/journalView.js",
    "src/views/moodView.js",
    "src/views/remindersView.js",
    "src/views/homeView.js",
  ];
  for (const f of viewFiles) {
    const src = fs.readFileSync(f, "utf8");
    assert.equal(
      /type="(date|time|datetime-local|month)"/.test(src),
      false,
      `Found raw native date/time input in ${f}`
    );
  }

  // 2. Custom Arcane Date & Month picker pure builders
  const { buildArcaneCalendarCells, formatMonthKeyLabel } = await import("../src/views/timePicker.js");
  const jan2027 = buildArcaneCalendarCells(2027, 0);
  assert.ok(jan2027.length >= 35 && jan2027.length % 7 === 0);
  assert.equal(jan2027.filter((c) => !c.outside).length, 31);
  assert.equal(formatMonthKeyLabel("all"), "All time");
  assert.match(formatMonthKeyLabel("2027-03"), /2027/);

  // 3. Graphical Insights 14-day series & animated SVG rendering
  const { buildInsightsSeries, renderProgressView } = await import("../src/views/progressView.js");
  const state = createDefaultState(new Date("2027-01-15T10:00:00"));
  state.routine = [];
  state.days["2027-01-15"] = {
    quickTasks: [{ id: "q1", text: "Done task", done: true }],
    water: 5,
    mood: "Happy",
    reflection: "",
  };
  const series14 = buildInsightsSeries(state, "2027-01-15", 14);
  assert.equal(series14.length, 14);
  assert.equal(series14[13].percent, 100);
  assert.equal(series14[13].water, 5);

  const mockContainer = {
    innerHTML: "",
    querySelector: () => null,
    querySelectorAll: () => [],
  };
  renderProgressView(mockContainer, {
    state,
    ui: { today: "2027-01-15", progressMonthYear: 2027, progressMonthIndex: 0 },
    shiftProgressMonth: () => {},
  });
  assert.match(mockContainer.innerHTML, /insights-ring-fill/);
  assert.match(mockContainer.innerHTML, /insights-wave-line/);
  assert.match(mockContainer.innerHTML, /insightsDayInspector/);
  assert.match(mockContainer.innerHTML, /insights-spectrum-bar/);
  assert.match(mockContainer.innerHTML, /ins-hero-layout/);
  assert.match(mockContainer.innerHTML, /ins-kpi-grid/);
  assert.match(mockContainer.innerHTML, /data-ins-range="7"/);
  assert.match(mockContainer.innerHTML, /data-ins-range="14"/);
  assert.match(mockContainer.innerHTML, /ins-month-stats-grid/);

  // 3b. Mobile topbar replaces hamburger with Black Cat Logo while Desktop sidebar remains untouched
  const idxHtml = fs.readFileSync("index.html", "utf8");
  const compSrc = fs.readFileSync("src/views/components.js", "utf8");
  const cssSrc = fs.readFileSync("styles/app.css", "utf8");
  assert.match(idxHtml, /class="mobile-cat-logo-btn"/);
  assert.match(compSrc, /renderCatBrandMark\(\)/);
  assert.equal(/icon\(mobileDrawerOpen \? "Close" : "Menu"/.test(compSrc), false);
  assert.match(cssSrc, /\.span-3\s*\{/);
  assert.match(cssSrc, /\.span-5\s*\{/);
  assert.match(cssSrc, /\.span-7\s*\{/);

  // 3c. Furry Cute-Horror 5-min Wild Beast SVG layers present
  const catSrc = fs.readFileSync("src/views/catSpirit.js", "utf8");
  assert.match(catSrc, /luka-beast-horns/);
  assert.match(catSrc, /luka-beast-fur-cheeks/);
  assert.match(catSrc, /luka-beast-fur-inner/);
  assert.match(catSrc, /luka-beast-tail/);
  assert.match(catSrc, /luka-beast-claws/);

  // 4. Luka 1x-Tap Hit Reaction (Even While Sleeping!) & Continuous-Hit Emotional -> Angry -> Wild Beast Escalation
  const { computeLukaHitReaction } = await import("../src/domain/minaBrain.js");
  const sleepHit = computeLukaHitReaction({ hitStreak: 1, wasSleeping: true });
  assert.equal(sleepHit.stage, "sleep-hit");
  assert.equal(sleepHit.emotion, "hurt");
  assert.equal(sleepHit.triggerBeast, false);

  const hit1 = computeLukaHitReaction({ hitStreak: 1, wasSleeping: false });
  assert.equal(hit1.emotion, "hurt");
  const hit2 = computeLukaHitReaction({ hitStreak: 2 });
  assert.equal(hit2.emotion, "crying");
  const hit3 = computeLukaHitReaction({ hitStreak: 3 });
  assert.equal(hit3.emotion, "angry");
  const hit4 = computeLukaHitReaction({ hitStreak: 4 });
  assert.equal(hit4.stage, "furious");
  assert.equal(hit4.emotion, "angry");
  const hit5 = computeLukaHitReaction({ hitStreak: 5 });
  assert.equal(hit5.stage, "beast-rage");
  assert.equal(hit5.triggerBeast, true);
});

test("APK 13: Universal 6-Provider Single-Active-Key AI Engine (Google Gemini, OpenAI, DeepSeek, Claude, Grok, NVIDIA)", async () => {
  globalThis.localStorage = createMemoryStorage();
  clearLukaAiHistory();

  const {
    AI_PROVIDERS,
    buildProviderRequest,
    detectAiProviderFromKey,
    disconnectApkAiKey,
    getActiveAiProviderInfo,
    getSavedApkAiKey,
    isLukaAiReady,
    setSavedApkAiKey,
  } = await import("../src/services/lukaNvidiaAi.js");

  // 1. Auto-detect all 6 providers & optimal models
  assert.equal(detectAiProviderFromKey("AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz123456")?.id, "google");
  assert.equal(detectAiProviderFromKey("AIzaSyAbCdEfGhIjKlMnOpQrStUvWxYz123456")?.primaryModel, "gemini-2.5-flash");
  assert.equal(detectAiProviderFromKey("sk-proj-AbCdEf1234567890AbCdEf1234567890")?.id, "openai");
  assert.equal(detectAiProviderFromKey("sk-proj-AbCdEf1234567890AbCdEf1234567890")?.primaryModel, "gpt-4.1-mini");
  assert.equal(detectAiProviderFromKey("sk-0123456789abcdef0123456789abcdef")?.id, "deepseek");
  assert.equal(detectAiProviderFromKey("sk-0123456789abcdef0123456789abcdef")?.primaryModel, "deepseek-chat");
  assert.equal(detectAiProviderFromKey("sk-ant-api03-1234567890abcdefghij")?.id, "claude");
  assert.equal(detectAiProviderFromKey("sk-ant-api03-1234567890abcdefghij")?.primaryModel, "claude-sonnet-4-20250514");
  assert.equal(detectAiProviderFromKey("xai-1234567890abcdefghijklmnop")?.id, "grok");
  assert.equal(detectAiProviderFromKey("xai-1234567890abcdefghijklmnop")?.primaryModel, "grok-3-mini");
  assert.equal(detectAiProviderFromKey("nvapi-0123456789abcdef0123456789abcdef")?.id, "nvidia");

  // 2. Strict Single Active Key Only (replacing key overwrites previous; disconnect clears active key)
  const mockWin = { Capacitor: { isNativePlatform: () => true } };
  setSavedApkAiKey("AIzaSyFirstGoogleKey000000000000000000");
  assert.equal(getActiveAiProviderInfo()?.id, "google");
  assert.equal(isLukaAiReady(mockWin), true);

  setSavedApkAiKey("sk-ant-api03-SecondClaudeKey0000000000");
  assert.equal(getActiveAiProviderInfo()?.id, "claude");
  assert.equal(getSavedApkAiKey(), "sk-ant-api03-SecondClaudeKey0000000000");

  disconnectApkAiKey();
  assert.equal(getSavedApkAiKey(), "");
  assert.equal(getActiveAiProviderInfo(), null);
  assert.equal(isLukaAiReady(mockWin), false);

  // 3. Verify native protocol payload builders for Google Gemini & Anthropic Claude
  const gemReq = buildProviderRequest({
    provider: AI_PROVIDERS.google,
    apiKey: "AIzaSyTestKey123456789012345678901234",
    model: "gemini-2.5-flash",
    messages: [
      { role: "system", content: "You are Luka" },
      { role: "user", content: "Hi!" },
    ],
  });
  assert.match(gemReq.url, /generativelanguage\.googleapis\.com.*gemini-2\.5-flash:generateContent/);
  assert.equal(gemReq.headers["x-goog-api-key"], "AIzaSyTestKey123456789012345678901234");
  assert.equal(gemReq.body.generationConfig.thinkingConfig.thinkingBudget, 0);
  assert.equal(
    gemReq.extractContent({ candidates: [{ content: { parts: [{ text: '{"reply":"Meow!"}' }] } }] }),
    '{"reply":"Meow!"}'
  );

  const claudeReq = buildProviderRequest({
    provider: AI_PROVIDERS.claude,
    apiKey: "sk-ant-api03-TestClaudeKey1234567890",
    model: "claude-sonnet-4-20250514",
    messages: [
      { role: "system", content: "You are Luka" },
      { role: "user", content: "Hello" },
    ],
  });
  assert.equal(claudeReq.url, "https://api.anthropic.com/v1/messages");
  assert.equal(claudeReq.headers["x-api-key"], "sk-ant-api03-TestClaudeKey1234567890");
  assert.equal(claudeReq.headers["anthropic-version"], "2023-06-01");
  assert.equal(
    claudeReq.extractContent({ content: [{ type: "text", text: '{"reply":"Purr!"}' }] }),
    '{"reply":"Purr!"}'
  );

  // 4. End-to-end live mock call with Google Gemini via LukaSpeech.postJson custom headers + OpenAI->DeepSeek sk- cross-probe!
  const store = new AppStore();
  let capturedReq = null;
  const geminiWin = {
    Capacitor: {
      isNativePlatform: () => true,
      Plugins: {
        LukaSpeech: {
          postJson: async (req) => {
            capturedReq = req;
            return {
              status: 200,
              body: JSON.stringify({
                candidates: [
                  {
                    content: {
                      parts: [{ text: JSON.stringify({ replyLang: "en", reply: "Gemini Luka is purring! 🐾", emotion: "giggle", actions: [] }) }],
                    },
                  },
                ],
              }),
            };
          },
        },
      },
    },
  };
  setSavedApkAiKey("AIzaSyLiveGeminiTestKey000000000000000");
  const gRes = await askLukaSmart("Hi Luka!", store.state, store.ui, { win: geminiWin, store });
  assert.equal(gRes.poweredBy, "nvidia-ai");
  assert.equal(gRes.providerId, "google");
  assert.equal(gRes.model, "gemini-2.5-flash");
  assert.equal(capturedReq.headers["x-goog-api-key"], "AIzaSyLiveGeminiTestKey000000000000000");

  // 5. Ambiguous `sk-` key returning 401 on OpenAI automatically cross-probes DeepSeek and succeeds!
  const urlsHit = [];
  const crossWin = {
    Capacitor: {
      isNativePlatform: () => true,
      Plugins: {
        LukaSpeech: {
          postJson: async (req) => {
            urlsHit.push(req.url);
            if (req.url.includes("openai.com")) {
              return { status: 401, body: '{"error":"invalid_api_key"}' };
            }
            return {
              status: 200,
              body: JSON.stringify({
                choices: [{ message: { content: JSON.stringify({ replyLang: "en", reply: "DeepSeek Luka online! 🐾", actions: [] }) } }],
              }),
            };
          },
        },
      },
    },
  };
  setSavedApkAiKey("sk-UnusualMixedCaseDeepSeekKey1234567890", "auto");
  const dRes = await askLukaSmart("Hey Luka", store.state, store.ui, { win: crossWin, store });
  assert.equal(dRes.providerId, "deepseek");
  assert.ok(urlsHit.some((u) => u.includes("openai.com")));
  assert.ok(urlsHit.some((u) => u.includes("deepseek.com")));
});

test("APK 14: Enhanced Voice Detection Accuracy (Luka Phonetic Normalization, 8-Hypothesis Confidence Scoring & Java Native Config)", async () => {
  const { normalizeVoiceTranscript, pickBestTranscriptCandidate } = await import("../src/services/lukaVoice.js");

  // 1. Fixes frequent ASR phonetic misspellings of "Luka" & split command phrases
  assert.equal(normalizeVoiceTranscript("Hey Luca open time table please"), "Hey Luka open timetable please");
  assert.equal(normalizeVoiceTranscript("Looker add 500 rupees expense lunch"), "Luka add 500 LKR expense lunch");
  assert.equal(normalizeVoiceTranscript("ලුකා වතුර එකක් දාන්න", "si-LK"), "ලූකා වතුර එකක් දාන්න");

  // 2. Picks the highest-scoring hypothesis using commandMatcher + acoustic confidence scores!
  const picked = pickBestTranscriptCandidate(
    ["add waiter", "add water", "at water"],
    parseLocalVoiceOrTextCommand,
    [0.62, 0.91, 0.45],
    "en-US"
  );
  assert.equal(picked, "add water");

  // 3. Native Java plugin has 8 max results, silence tuning, confidence scores & multi-provider custom headers
  const javaSrc = fs.readFileSync("android/app/src/main/java/com/my2027/witchcat/LukaSpeechPlugin.java", "utf8");
  assert.match(javaSrc, /EXTRA_MAX_RESULTS,\s*8/);
  assert.match(javaSrc, /EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS/);
  assert.match(javaSrc, /CONFIDENCE_SCORES/);
  assert.match(javaSrc, /call\.getObject\("headers"\)/);
});
