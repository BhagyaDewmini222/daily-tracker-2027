/**
 * Luka Hidden Assistant — Full App Management Action Executor, Bilingual Command Parser
 * (English + Sinhala + Singlish), and Proactive User Mistake/Anomaly Watcher!
 */

import { getDaySummary } from "../domain/algorithms.js";
import { TIMETABLE_TEMPLATES } from "../domain/templates.js";
import { addDays, diffDays, formatDateKey, isValidDateKey } from "../utils/date.js";
import { formatLKR, uid } from "../utils/format.js";
import { detectUserLanguage } from "./lukaVoice.js";

const VALID_PAGES = {
  home: "Home",
  dashboard: "Home",
  calendar: "Calendar",
  progress: "Progress",
  insights: "Progress",
  stats: "Progress",
  habits: "Habits",
  habit: "Habits",
  goals: "Goals",
  goal: "Goals",
  journal: "Journal",
  diary: "Journal",
  mood: "Mood",
  money: "Money",
  finance: "Money",
  budget: "Money",
  wallet: "Money",
  reminders: "Reminders",
  reminder: "Reminders",
  profile: "Profile",
  settings: "Profile",
  // Sinhala & Sinhala-phonetic English page keywords
  "මුල්": "Home",
  "හෝම්": "Home",
  "කැලැන්ඩර": "Calendar",
  "කැලැන්ඩර්": "Calendar",
  "ප්‍රගති": "Progress",
  "ප්‍රොග්‍රස්": "Progress",
  "පුරුදු": "Habits",
  "හැබිට්": "Habits",
  "ඉලක්ක": "Goals",
  "ගෝල්": "Goals",
  "ඩයරි": "Journal",
  "ජර්නල්": "Journal",
  "මූඩ්": "Mood",
  "මුදල්": "Money",
  "සල්ලි": "Money",
  "වියදම්": "Money",
  "මනී": "Money",
  "මතක්": "Reminders",
  "රිමයින්ඩර්": "Reminders",
  "සැකසුම්": "Profile",
  "ප්‍රොෆයිල්": "Profile",
};

function normalizeSpokenSinhalaNumbers(text) {
  return String(text || "")
    .replace(/පන්දාහක්|පන්දාහ/g, "5000")
    .replace(/දෙදාහක්|දෙදාහ/g, "2000")
    .replace(/දාහක්|දාහ/g, "1000")
    .replace(/පන්සීයක්|පන්සියයක්|පන්සීය/g, "500")
    .replace(/සීයක්|සියයක්|සීය/g, "100")
    .replace(/තිහකින්|තිහ/g, "30")
    .replace(/විස්සකින්|විස්ස/g, "20")
    .replace(/පහළොවකින්|පහළොව/g, "15")
    .replace(/දහයකින්|දහය/g, "10")
    .replace(/පහකින්|පහක්/g, "5");
}

function normalizeMood(raw) {
  const s = String(raw || "").toLowerCase();
  if (/(amazing|great|awesome|excited|super|සුපිරි|නියම)/.test(s)) return "Amazing 😍";
  if (/(happy|good|nice|smile|සතුට|හොඳ)/.test(s)) return "Happy 😊";
  if (/(calm|peace|okay|fine|chill|සන්සුන්|සාමාන්‍ය)/.test(s)) return "Okay 😐";
  if (/(tired|sleepy|exhaust|මහන්සි|නිදිමත)/.test(s)) return "Tired 😴";
  if (/(stress|angry|annoy|overwhelm|පීඩන|තරහ)/.test(s)) return "Stressed 😤";
  if (/(sad|cry|down|lonely|දුක|අඬන)/.test(s)) return "Sad 😔";
  return "Happy 😊";
}

function futureIsoInMinutes(minutes) {
  const d = new Date(Date.now() + Math.max(1, Number(minutes) || 15) * 60000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${day}T${hh}:${mm}`;
}

/**
 * Deterministic offline/instant parser for direct English, Sinhala & Singlish app commands.
 * Works even without internet AND acts as a safety net alongside NVIDIA AI JSON actions!
 */
export function parseLocalVoiceOrTextCommand(rawText) {
  const text = normalizeSpokenSinhalaNumbers(String(rawText || "").trim());
  if (!text) return null;
  const low = text.toLowerCase();

  // 1. Undo
  if (/^(undo|undo last|revert|ආපසු ගන්න|අවලංගු කරන්න|අන්ඩූ)\b/i.test(text) || /(ආපසු ගන්න|අවලංගු කරන්න|අන්ඩූ)/.test(text)) {
    return { type: "undo" };
  }

  // 2. Sleep / Wake Luka
  if (/(go to sleep|sleep luka|luka sleep|නිදාගන්න|නිදා ගන්න|නිදියන්න|nidaganna|ස්ලීප් ලූකා)/i.test(low)) {
    return { type: "sleep_luka" };
  }
  if (/(wake up luka|luka wake|ඇහැරෙන්න|ඇහැරියන්|aharenna|වේක් අප්)/i.test(low)) {
    return { type: "wake_luka" };
  }

  // 3. Weather refresh
  if (/(check weather|refresh weather|update weather|what'?s the weather|කාලගුණ|වෙදර්|kalagunaya)/i.test(low)) {
    return { type: "refresh_weather" };
  }

  // 4. Water / Hydration (standard + broken English + Singlish + spoken Sinhala + Sinhala-phonetic English)
  const waterSetMatch = text.match(/(?:set water(?: to)?|water|වතුර වීදුරු)\s+(\d{1,2})\b/i);
  if (waterSetMatch && !/(බිව්වා|දාන්න|එකතු)/.test(text)) {
    return { type: "set_water", count: Number(waterSetMatch[1]) };
  }
  if (
    /(add water|water add|water\s*\+\s*1|drink(?:ing|ed)?\s*(?:\d+\s*)?water|drank water|drunk water|\+1 water|log water|වතුර|වෝටර්|ඇඩ් වෝටර්|wathura|watura|wathur)/i.test(
      low
    ) &&
    !/(how much|left|goal|කීයක්|\?)/i.test(low)
  ) {
    return { type: "add_water", delta: 1 };
  }

  // 5. Carryover
  if (/(bring carryover|pull carryover|move unfinished|carryover|ඉතිරි වැඩ ගේන්න)/i.test(low)) {
    return { type: "bring_carryover" };
  }

  // 6. Add Reminder (English + Singlish + spoken Sinhala natural word order: "විනාඩි 15කින් ... මතක් කරන්න" OR "... මතක් කරන්න")
  const remMinMatch = text.match(
    /(?:remind(?: me)?|මතක් කරන්න|මතක් කරපන්|mathak\s*(?:karanna|krnna)|matak\s*(?:karanna|krnna)).*?(\d{1,3})\s*(?:minutes|minute|mins|min|විනාඩි|vinadi)(?:කින්|ක්)?(?:\s+(?:to|about|for|passe|psse|පස්සේ))?\s*(.+)?/i
  );
  if (remMinMatch) {
    const mins = Number(remMinMatch[1]) || 15;
    const remText = (remMinMatch[2] || text.replace(/^.*?(?:to|about)\s+/i, "") || "Quick reminder").trim();
    return { type: "add_reminder", text: remText, inMinutes: mins };
  }
  const remPrefixMinMatch = text.match(
    /(?:විනාඩි\s*)?(\d{1,3})\s*(?:minutes|minute|mins|min|විනාඩි|vinadi)?(?:කින්|ක්)?\s*(?:passe|psse|later|in|පස්සේ)?\s*(.+?)\s*(?:mathak|matak|මතක්)\s*(?:karanna|krnna|කරන්න|කරපන්)/i
  );
  if (remPrefixMinMatch && /(විනාඩි|min|vinadi|කින්)/.test(text)) {
    return {
      type: "add_reminder",
      text: (remPrefixMinMatch[2] || "Quick reminder").trim(),
      inMinutes: Number(remPrefixMinMatch[1]) || 15,
    };
  }
  const remPrefixMinAfter = text.match(
    /(\d{1,3})\s*(?:minutes|minute|mins|min|විනාඩි|vinadi)(?:කින්)?\s*(?:passe|psse|later|in|පස්සේ)?\s*(?:mathak|matak|මතක්)\s*(?:karanna|krnna|කරන්න)\s*(.+)?/i
  );
  if (remPrefixMinAfter) {
    return {
      type: "add_reminder",
      text: (remPrefixMinAfter[2] || "Quick reminder").trim(),
      inMinutes: Number(remPrefixMinAfter[1]) || 15,
    };
  }
  const remSimpleMatch = text.match(
    /^(?:remind(?: me)?(?: to)?|add reminder|set reminder|රිමයින්ඩර්(?:\s+එකක්)?(?:\s+දාන්න)?|මට\s+)?(?:මතක් කරන්න|මතක් කරපන්|mathak\s*(?:karanna|krnna)|matak\s*(?:karanna|krnna))\s+(.+)/i
  );
  if (remSimpleMatch) {
    return { type: "add_reminder", text: remSimpleMatch[1].trim(), inMinutes: 30 };
  }
  const remSuffixSi = text.match(/^(?:මට\s+)?(.+?)\s+(?:කියලා\s+)?(?:මතක් කරන්න|මතක් කරපන්|රිමයින්ඩර් දාන්න)$/);
  if (remSuffixSi && remSuffixSi[1].length >= 2) {
    return { type: "add_reminder", text: remSuffixSi[1].trim(), inMinutes: 30 };
  }

  // 7. Add Money Transaction (English + Singlish + natural spoken Sinhala verb-first OR amount-first!)
  const expMatch = text.match(
    /(?:add expense|spent|spend|paid|cost|expense|ස්පෙන්ට්|වියදම|වියදම්|viyadam|wiyadam|viyadama|wiyadama)[^\d]*(\d+(?:\.\d{1,2})?)\s*(?:k|ක්)?\s*(?:rs\.?|lkr|rupees?|රුපියල්)?\s*(?:on|for|walata|වලට|එකට)?\s*(.*)/i
  );
  if (expMatch) {
    const amount = Number(expMatch[1]);
    const desc = (expMatch[2] || "Quick expense").replace(/^(?:una|wuna|wela|වුණා|කළා|ගියා)\s+/i, "").trim() || "Quick expense";
    if (amount > 0) return { type: "add_transaction", txType: "expense", amount, desc };
  }
  const expAmountFirst = text.match(
    /(?:ada\s+|today\s+|අද\s+)?(?:rs\.?|lkr|රුපියල්)?\s*(\d+(?:\.\d{1,2})?)\s*(?:k|ක්|rs\.?|lkr|rupees?)?\s*(?:spent|spend|paid|cost|viyadam|wiyadam|වියදම්|වියදම|ගෙව්වා|ගියා)\s*(?:una|wuna|වුණා|කළා|on|for|වලට|එකට)?\s*(.*)/i
  );
  if (expAmountFirst) {
    const amount = Number(expAmountFirst[1]);
    const desc = (expAmountFirst[2] || "Quick expense").replace(/\b(walata|una|wuna)\b/gi, "").replace(/(වලට|එකට|වුණා|කළා)/g, "").trim() || "Quick expense";
    if (amount > 0) return { type: "add_transaction", txType: "expense", amount, desc };
  }
  // Natural Sinhala "කෑම වලට රුපියල් 500ක් වියදම් වුණා / ගෙව්වා / ගියා"
  const expSiSubjectFirst = text.match(
    /^(?:අද\s+)?(.+?)\s+(?:වලට|එකට|සඳහා)\s+(?:රුපියල්\s*)?(\d+(?:\.\d{1,2})?)(?:ක්)?\s*(?:වියදම්|වියදම|ගෙව්වා|ගියා)/
  );
  if (expSiSubjectFirst) {
    const amount = Number(expSiSubjectFirst[2]);
    const desc = expSiSubjectFirst[1].trim() || "වියදම";
    if (amount > 0) return { type: "add_transaction", txType: "expense", amount, desc };
  }
  const incMatch = text.match(
    /(?:add income|earned|received|got salary|income|ආදායම|ආදායම්|පඩි|adayam)[^\d]*(\d+(?:\.\d{1,2})?)\s*(?:ක්)?\s*(?:rs\.?|lkr|rupees?|රුපියල්)?\s*(?:from|for)?\s*(.*)/i
  );
  if (incMatch) {
    const amount = Number(incMatch[1]);
    const desc = (incMatch[2] || "Income").replace(/^(?:ලැබුණා|ආවා)\s*/, "").trim() || "Income";
    if (amount > 0) return { type: "add_transaction", txType: "income", amount, desc };
  }
  const incSiAmountFirst = text.match(
    /(?:රුපියල්\s*)?(\d+(?:\.\d{1,2})?)(?:ක්)?\s*(?:ලැබුණා|ආදායම|ආදායම්|ආවා)\s*(.*)/
  );
  if (incSiAmountFirst) {
    const amount = Number(incSiAmountFirst[1]);
    const desc = (incSiAmountFirst[2] || "ආදායම").trim() || "ආදායම";
    if (amount > 0) return { type: "add_transaction", txType: "income", amount, desc };
  }

  // 8. Add Quick Task (English + broken English + Singlish + spoken Sinhala + Sinhala-phonetic English)
  const taskMatch = text.match(
    /^(?:add(?: a)?(?: quick)? task|task add|add todo|todo add|new task|add to my tasks|ඇඩ් ටාස්ක්|වැඩක් දාන්න|වැඩක් එකතු කරන්න|ටාස්ක් එකක් දාන්න|(?:task|wada|weda)\s+(?:ekak|ekk)\s+(?:danna|dnna))\s*[:\-]?\s*(.+)/i
  );
  if (taskMatch) {
    return { type: "add_quick_task", text: taskMatch[1].trim() };
  }
  const taskSiSuffix = text.match(/^(.+?)\s+(?:කියලා\s+)?(?:වැඩක් දාන්න|ටාස්ක් එකක් දාන්න|වැඩ ලැයිස්තුවට දාන්න|එකතු කරන්න)$/);
  if (taskSiSuffix && taskSiSuffix[1].length >= 2 && !/(වතුර|පුරුද්ද|ඉලක්ක|මතක්)/.test(taskSiSuffix[1])) {
    return { type: "add_quick_task", text: taskSiSuffix[1].trim() };
  }

  // 9. Complete Task (English + spoken Sinhala)
  const doneMatch = text.match(/^(?:complete|finish|check off|mark done|done with|කම්ප්ලීට්|ඉවර කළා)\s+(.+?)(?:\s+done)?$/i);
  if (doneMatch && doneMatch[1].length >= 2) {
    return { type: "complete_task", query: doneMatch[1].trim() };
  }
  const doneSiSuffix = text.match(/^(.+?)\s+(?:වැඩේ\s+)?(?:ඉවරයි|ඉවර කළා|සම්පූර්ණ කළා)$/);
  if (doneSiSuffix && doneSiSuffix[1].length >= 2) {
    return { type: "complete_task", query: doneSiSuffix[1].trim() };
  }

  // 10. Set Daily Focus
  const focusMatch = text.match(/^(?:set(?: today'?s)? focus(?: to)?|today'?s focus is|focus on|සෙට් ෆෝකස්|අද ප්‍රධාන වැඩේ)\s*[:\-]?\s*(.+)/i);
  if (focusMatch) {
    return { type: "set_focus", text: focusMatch[1].trim() };
  }

  // 11. Add Habit
  const addHabMatch = text.match(/^(?:add(?: a)? habit|new habit|පුරුද්දක් දාන්න|ඇඩ් හැබිට්)\s*[:\-]?\s*(.+)/i);
  if (addHabMatch) {
    return { type: "add_habit", name: addHabMatch[1].trim() };
  }

  // 12. Add Goal
  const addGoalMatch = text.match(/^(?:add(?: a)? goal|new goal|ඉලක්කයක් දාන්න|ඇඩ් ගෝල්)\s*[:\-]?\s*(.+)/i);
  if (addGoalMatch) {
    return { type: "add_goal", title: addGoalMatch[1].trim() };
  }

  // 13. Journal entry
  const jourMatch = text.match(/^(?:write in journal|add journal|journal entry|journal|dear diary|ඩයරියේ ලියන්න|ජර්නල්)\s*[:\-]?\s*(.+)/i);
  if (jourMatch) {
    return { type: "add_journal", text: jourMatch[1].trim() };
  }

  // 14. Log Mood (explicit English + natural spoken Sinhala emotions!)
  const moodMatch = text.match(/^(?:log mood|set mood|my mood is|mood)\s+(.+)/i);
  if (moodMatch) {
    return { type: "set_mood", mood: normalizeMood(moodMatch[1]) };
  }
  if (/^(?:මට|අද මට)?\s*(?:හරිම|ගොඩක්)?\s*(?:මහන්සියි|මහන්සි|නිදිමතයි|දුකයි|සතුටුයි|තරහයි|පීඩන)/.test(text)) {
    return { type: "set_mood", mood: normalizeMood(text) };
  }

  // 15. Timetable Create / Edit / Delete / Clear / Template / Open
  if (/(clear|delete all|remove all|wipe)\s+(?:my\s+)?timetable|කාලසටහන මකන්න/i.test(low)) {
    return { type: "clear_timetable" };
  }
  const tplMatch = text.match(/(?:apply|load|use|create|make|build)\s+(?:a\s+)?(?:new\s+)?(student|university|office|al_original|a\/l|study)\s+(?:daily\s+)?(?:timetable|time\s*table|schedule|routine)/i);
  if (tplMatch) {
    const raw = tplMatch[1].toLowerCase();
    const key = raw === "a/l" ? "al_original" : raw === "study" ? "student" : raw;
    return { type: "apply_timetable_template", template: key };
  }
  if (
    /(?:create|make|build|generate)\s+(?:me\s+)?(?:a\s+)?(?:new\s+)?(?:daily\s+)?(?:timetable|time\s*table|schedule|routine)|(?:අලුත්\s+)?(?:පාඩම්\s+)?කාලසටහන(?:ක්)?\s*(?:හදන්න|හදලා දෙන්න|සාදන්න)/i.test(
      text
    )
  ) {
    return { type: "apply_timetable_template", template: "student" };
  }
  const addTtMatch = text.match(
    /^(?:add to timetable|add timetable(?: row)?|schedule)\s+(?:at\s+)?(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s*[-:]?\s*(.+)/i
  );
  if (addTtMatch) {
    return { type: "add_timetable_row", time: addTtMatch[1].trim().toUpperCase(), task: addTtMatch[2].trim() };
  }
  const delTtMatch = text.match(/^(?:delete|remove)\s+(?:from\s+)?(?:timetable|schedule|routine)\s*[:\-]?\s*(.+)/i);
  if (delTtMatch) {
    return { type: "delete_timetable_row", query: delTtMatch[1].trim() };
  }
  if (/(open|edit|show)\s+(?:my\s+)?(?:timetable|schedule)\s*(?:builder|editor)?|කාලසටහන හදන්න/i.test(low)) {
    return { type: "open_timetable_editor" };
  }

  // 16. Delete specific Task / Habit / Goal / Reminder / Expense
  const delTask = text.match(/^(?:delete|remove)\s+(?:quick\s+)?task\s+(.+)/i);
  if (delTask) return { type: "delete_quick_task", query: delTask[1].trim() };
  const delHabit = text.match(/^(?:delete|remove)\s+habit\s+(.+)/i);
  if (delHabit) return { type: "delete_habit", query: delHabit[1].trim() };
  const delGoal = text.match(/^(?:delete|remove)\s+goal\s+(.+)/i);
  if (delGoal) return { type: "delete_goal", query: delGoal[1].trim() };
  const delRem = text.match(/^(?:delete|remove)\s+reminder\s+(.+)/i);
  if (delRem) return { type: "delete_reminder", query: delRem[1].trim() };
  const delTx = text.match(/^(?:delete|remove)\s+(?:expense|income|transaction)\s+(.+)/i);
  if (delTx) return { type: "delete_transaction", query: delTx[1].trim() };

  // 17. Go back / Date switching ("go back", "show tomorrow", "go to yesterday", "jump to today")
  if (/^(go back|back|previous page|ආපසු යන්න)$/i.test(text)) {
    return { type: "go_back" };
  }
  if (/(show|open|go to|switch to)\s+(today|tomorrow|yesterday)/i.test(low)) {
    const m = low.match(/(today|tomorrow|yesterday)/i);
    return { type: "select_date", date: m[1].toLowerCase() };
  }

  // 18. Open / Navigate Page (English + Sinhala + Sinhala-phonetic English like "ඕපන් මනී", "මුදල් පෙන්නන්න")
  const navMatch = text.match(/^(?:open|go to|move to|show|switch to|view)\s+(?:my\s+)?([a-z]+)/i);
  if (navMatch) {
    const page = VALID_PAGES[navMatch[1].toLowerCase()];
    if (page) return { type: "navigate", page };
  }
  for (const [kw, page] of Object.entries(VALID_PAGES)) {
    if (kw.charCodeAt(0) > 127 && text.includes(kw) && /(අරින්න|පෙන්නන්න|යන්න|බලන්න|ඕපන්|ගෝ ටු|පිටුව)/.test(text)) {
      return { type: "navigate", page };
    }
  }

  return null;
}

/**
 * Safely executes a structured Luka assistant action directly on `store`.
 */
export function executeLukaAgentAction(action, store, spiritCtrl = null) {
  if (!action || !action.type || action.type === "none" || !store) {
    return { executed: false };
  }
  const today = store.ui.today;

  switch (action.type) {
    case "add_quick_task": {
      const t = String(action.text || "").trim();
      if (!t) return { executed: false };
      store.addQuickTask(t, action.date || store.ui.selectedDate);
      return {
        executed: true,
        emotion: "giggle",
        summaryEn: `Added "${t}" to your tasks! 🐾`,
        summarySi: `"${t}" ඔයාගේ වැඩ ලැයිස්තුවට එකතු කළා! 🐾`,
      };
    }

    case "complete_task": {
      const q = String(action.query || "").trim().toLowerCase();
      if (!q) return { executed: false };
      const sum = getDaySummary(store.state, today, today);
      const rt = sum.routineTasks.find((r) => !r.done && r.task.toLowerCase().includes(q));
      if (rt) {
        store.toggleRoutineTask(rt.id, today);
        return {
          executed: true,
          emotion: "giggle",
          summaryEn: `Checked off "${rt.task}"! Boom, unstoppable! ⚡`,
          summarySi: `"${rt.task}" ඉවරයි කියලා ලකුණු කළා! නියමයි! ⚡`,
        };
      }
      const qt = sum.quickTasks.find((x) => !x.done && x.text.toLowerCase().includes(q));
      if (qt) {
        store.toggleQuickTask(qt.id, today);
        return {
          executed: true,
          emotion: "giggle",
          summaryEn: `Finished "${qt.text}"! Proud of you! ✨`,
          summarySi: `"${qt.text}" ඉවර කළා! ඔයා නම් සුපිරි! ✨`,
        };
      }
      return { executed: false };
    }

    case "uncheck_task": {
      const q = String(action.query || "").trim().toLowerCase();
      if (!q) return { executed: false };
      const sum = getDaySummary(store.state, today, today);
      const rt = sum.routineTasks.find((r) => r.done && r.task.toLowerCase().includes(q));
      if (rt) {
        store.toggleRoutineTask(rt.id, today);
        return {
          executed: true,
          emotion: "friendly",
          summaryEn: `Unchecked "${rt.task}"! 🐾`,
          summarySi: `"${rt.task}" ලකුණ ඉවත් කළා! 🐾`,
        };
      }
      const qt = sum.quickTasks.find((x) => x.done && x.text.toLowerCase().includes(q));
      if (qt) {
        store.toggleQuickTask(qt.id, today);
        return {
          executed: true,
          emotion: "friendly",
          summaryEn: `Unchecked "${qt.text}"! 🐾`,
          summarySi: `"${qt.text}" ලකුණ ඉවත් කළා! 🐾`,
        };
      }
      return { executed: false };
    }

    case "complete_all_tasks": {
      const sum = getDaySummary(store.state, today, today);
      let count = 0;
      for (const rt of sum.routineTasks) {
        if (!rt.done) {
          store.toggleRoutineTask(rt.id, today);
          count++;
        }
      }
      for (const qt of sum.quickTasks) {
        if (!qt.done) {
          store.toggleQuickTask(qt.id, today);
          count++;
        }
      }
      return {
        executed: count > 0,
        emotion: "giggle",
        summaryEn: count > 0 ? `Checked off all ${count} remaining tasks today! 👑✨` : "Everything is already done! ✨",
        summarySi: count > 0 ? `අද ඉතිරි වැඩ ${count} ම ඉවරයි කියලා ලකුණු කළා! 👑✨` : "වැඩ සේරම දැනටමත් ඉවරයි! ✨",
      };
    }

    case "add_water": {
      const delta = Math.max(1, Math.min(8, Number(action.delta) || 1));
      const cur = getDaySummary(store.state, today, today).water;
      const next = Math.min(24, cur + delta);
      store.setWaterCount(next, today);
      return {
        executed: true,
        emotion: "giggle",
        summaryEn: `Logged +${delta} glass of water (${next}/${store.state.profile.waterGoal || 8})! 💧`,
        summarySi: `වතුර වීදුරු +${delta} එකතු කළා (${next}/${store.state.profile.waterGoal || 8})! 💧`,
      };
    }

    case "set_water": {
      const count = Math.max(0, Math.min(24, Number(action.count) || 0));
      const day = store.ensureDay(today);
      day.water = count;
      store.commit(`Water set to ${count} glasses 💧`);
      return {
        executed: true,
        emotion: "giggle",
        summaryEn: `Set today's water to ${count} glasses! 💧`,
        summarySi: `අද වතුර වීදුරු ${count} ක් ලෙස සටහන් කළා! 💧`,
      };
    }

    case "set_focus": {
      const t = String(action.text || "").trim();
      if (!t) return { executed: false };
      store.setDailyFocus(t, today);
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: `Locked today's #1 focus: "${t}"! 🎯`,
        summarySi: `අද ප්‍රධාන ඉලක්කය ලෙස "${t}" දැම්මා! 🎯`,
      };
    }

    case "set_mood": {
      const m = normalizeMood(action.mood);
      const targetDate = action.date && isValidDateKey(action.date) ? action.date : today;
      store.setMood(m, targetDate);
      const comfort = /(Sad|Stressed|Tired)/.test(m);
      return {
        executed: true,
        emotion: comfort ? "comfort" : "giggle",
        summaryEn: comfort
          ? `Logged ${m}. Hey, breathe with Luka — tough moments pass and I'm right beside you! 💜`
          : `Logged ${m}! Love seeing that glow on you! ✨`,
        summarySi: comfort
          ? `${m} සටහන් කළා. බය වෙන්න එපා, ටිකක් විවේක ගන්න — ලූකා හැමවෙලේම ඔයා ළඟ ඉන්නවා! 💜`
          : `${m} සටහන් කළා! අද දවස නියමෙටම යනවා! ✨`,
      };
    }

    case "set_mood_filter": {
      store.setMoodMonthFilter(String(action.month || "all"));
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: `Filtered Mood history to ${action.month || "all"}! 💜`,
        summarySi: `මූඩ් පෙරහන යාවත්කාලීන කළා! 💜`,
      };
    }

    case "add_habit": {
      const name = String(action.name || "").trim();
      if (!name) return { executed: false };
      store.addHabit(name);
      return {
        executed: true,
        emotion: "giggle",
        summaryEn: `Added new habit "${name}"! Let's build a streak! 🔥`,
        summarySi: `අලුත් පුරුද්දක් "${name}" එකතු කළා! 🔥`,
      };
    }

    case "edit_habit": {
      const q = String(action.query || "").trim().toLowerCase();
      const newName = String(action.newName || action.name || "").trim();
      const hb = (store.state.habits || []).find((h) => q && h.name.toLowerCase().includes(q));
      if (!hb || !newName) return { executed: false };
      store.saveUndoSnapshot("rename habit");
      hb.name = newName.slice(0, 140);
      store.commit("Habit renamed ✓");
      return {
        executed: true,
        emotion: "giggle",
        summaryEn: `Renamed habit to "${hb.name}"! 🔥`,
        summarySi: `පුරුද්ද "${hb.name}" ලෙස වෙනස් කළා! 🔥`,
      };
    }

    case "toggle_habit": {
      const q = String(action.query || "").trim().toLowerCase();
      const hb = (store.state.habits || []).find((h) => h.name.toLowerCase().includes(q));
      if (!hb) return { executed: false };
      store.toggleHabit(hb.id, today);
      return {
        executed: true,
        emotion: "giggle",
        summaryEn: `Updated habit "${hb.name}"! 🔥`,
        summarySi: `"${hb.name}" පුරුද්ද සම්පූර්ණ කළා! 🔥`,
      };
    }

    case "add_goal": {
      const title = String(action.title || "").trim();
      if (!title) return { executed: false };
      store.addGoal({ title, deadline: action.deadline || "" });
      return {
        executed: true,
        emotion: "giggle",
        summaryEn: `Planted new goal "${title}"! Never give up! 🎯`,
        summarySi: `අලුත් ඉලක්කය "${title}" එකතු කළා! අතහරින්න එපා! 🎯`,
      };
    }

    case "update_goal": {
      const q = String(action.query || "").trim().toLowerCase();
      const g = (store.state.goals || []).find((x) => q && x.title.toLowerCase().includes(q));
      if (!g) return { executed: false };
      if (action.title || action.deadline !== undefined) {
        store.updateGoalDetails(g.id, {
          title: action.title || g.title,
          deadline: action.deadline !== undefined ? action.deadline : g.deadline,
        });
      }
      if (action.progress !== undefined && action.progress !== null) {
        store.updateGoalProgress(g.id, Number(action.progress));
      } else if (!action.title && action.deadline === undefined) {
        store.updateGoalProgress(g.id, Math.min(100, (g.progress || 0) + 10));
      }
      return {
        executed: true,
        emotion: "giggle",
        summaryEn: `Updated goal "${g.title}"! 🚀`,
        summarySi: `"${g.title}" ඉලක්කය යාවත්කාලීන කළා! 🚀`,
      };
    }

    case "add_transaction": {
      const txType = action.txType === "income" || action.typeKind === "income" ? "income" : "expense";
      const amount = Number(action.amount);
      if (!Number.isFinite(amount) || amount <= 0) return { executed: false };
      const desc = String(action.desc || (txType === "income" ? "Income" : "Expense")).trim();
      const ok = store.addTransaction({
        type: txType,
        amount,
        desc,
        category: action.category || (txType === "income" ? "Income" : "Other"),
        date: action.date || today,
      });
      if (!ok) return { executed: false };
      return {
        executed: true,
        emotion: "giggle",
        summaryEn: `Logged ${txType} ${formatLKR(amount)} (${desc})! 💸`,
        summarySi: `${formatLKR(amount)} (${desc}) ${txType === "income" ? "ආදායම" : "වියදම"} සටහන් කළා! 💸`,
      };
    }

    case "add_reminder": {
      const text = String(action.text || "").trim();
      if (!text) return { executed: false };
      const at = action.at || futureIsoInMinutes(action.inMinutes || 30);
      const ok = store.addReminder({ text, at });
      if (!ok) return { executed: false };
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: `Reminder set: "${text}"! Luka will ring your phone right on time! 🔔`,
        summarySi: `"${text}" මතක් කිරීම දැම්මා! වෙලාවටම ලූකා මතක් කරන්නම්! 🔔`,
      };
    }

    case "add_journal": {
      const entry = String(action.text || "").trim();
      const targetDate = action.date && isValidDateKey(action.date) ? action.date : today;
      if (action.mode === "replace") {
        store.setReflection(entry, targetDate);
      } else {
        if (!entry) return { executed: false };
        const prev = store.state.days[targetDate]?.reflection || "";
        const next = prev ? `${prev}\n${entry}` : entry;
        store.setReflection(next, targetDate);
      }
      return {
        executed: true,
        emotion: "comfort",
        summaryEn: `Saved your thought safely in your Journal! 💜`,
        summarySi: `ඔයාගේ සටහන ඩයරියේ සුරැකුවා! 💜`,
      };
    }

    case "set_journal_search": {
      store.setJournalSearch(String(action.query || ""));
      if (store.ui.page !== "Journal") store.navigate("Journal");
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: `Searched Journal for "${action.query || ""}"! 📖`,
        summarySi: `ඩයරියේ "${action.query || ""}" සෙව්වා! 📖`,
      };
    }

    case "shift_progress_month": {
      const delta = Number(action.delta) >= 0 ? 1 : -1;
      store.shiftProgressMonth(delta);
      if (store.ui.page !== "Progress") store.navigate("Progress");
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: delta > 0 ? "Moved Insights to next month! 📊" : "Moved Insights to previous month! 📊",
        summarySi: delta > 0 ? "ඊළඟ මාසයේ ප්‍රගතිය පෙන්නනවා! 📊" : "පසුගිය මාසයේ ප්‍රගතිය පෙන්නනවා! 📊",
      };
    }

    case "update_notifications": {
      const patch = {};
      for (const k of ["enabled", "hydrationNudges", "streakGuard", "eveningCheckin", "goalAlerts"]) {
        if (typeof action[k] === "boolean") patch[k] = action[k];
      }
      if (!Object.keys(patch).length) return { executed: false };
      store.updateNotificationPrefs(patch);
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: "Updated your notification preferences! 🔔",
        summarySi: "දැනුම්දීම් සැකසුම් යාවත්කාලීන කළා! 🔔",
      };
    }

    case "add_timetable_row": {
      const task = String(action.task || "").trim();
      if (!task) return { executed: false };
      store.saveUndoSnapshot("timetable update");
      const current = (store.state.routine || []).map((r) => ({ ...r }));
      current.push({ id: uid("rt"), time: String(action.time || "").trim(), task });
      store.ui.routineDraft = current;
      store.saveRoutineDraft();
      return {
        executed: true,
        emotion: "giggle",
        summaryEn: `Added "${task}"${action.time ? ` (${action.time})` : ""} to your Timetable! ⏰`,
        summarySi: `"${task}" ඔයාගේ දෛනික කාලසටහනට එකතු කළා! ⏰`,
      };
    }

    case "create_timetable": {
      const rawRows = Array.isArray(action.rows) ? action.rows : [];
      const rows = rawRows
        .map((r) => ({
          id: uid("rt"),
          time: String(r?.time || "").trim(),
          task: String(r?.task || r?.title || "").trim(),
        }))
        .filter((r) => r.task.length > 0);
      if (!rows.length) return { executed: false };
      store.saveUndoSnapshot("create timetable");
      store.ui.routineDraft = rows;
      store.saveRoutineDraft();
      if (store.ui.page !== "Home") store.navigate("Home");
      return {
        executed: true,
        emotion: "giggle",
        summaryEn: `Created your new ${rows.length}-block Daily Timetable! ⏰✨`,
        summarySi: `බ්ලොක් ${rows.length} කින් අලුත් දෛනික කාලසටහන හැදුවා! ⏰✨`,
      };
    }

    case "apply_timetable_template": {
      const key = String(action.template || "student").toLowerCase();
      const tplKey = TIMETABLE_TEMPLATES[key] ? key : "student";
      store.saveUndoSnapshot("apply timetable template");
      store.applyRoutineTemplate(tplKey);
      store.saveRoutineDraft();
      if (store.ui.page !== "Home") store.navigate("Home");
      return {
        executed: true,
        emotion: "giggle",
        summaryEn: `Loaded the ${TIMETABLE_TEMPLATES[tplKey].label} timetable for you! ⏰✨`,
        summarySi: `${TIMETABLE_TEMPLATES[tplKey].label} කාලසටහන දැම්මා! ⏰✨`,
      };
    }

    case "edit_timetable_row": {
      const routine = store.state.routine || [];
      const q = String(action.query || "").trim().toLowerCase();
      let idx = typeof action.index === "number" && action.index >= 0 && action.index < routine.length
        ? action.index
        : routine.findIndex(
            (r) =>
              (q && r.task.toLowerCase().includes(q)) ||
              (q && String(r.time || "").toLowerCase().includes(q))
          );
      if (idx < 0) return { executed: false };
      store.saveUndoSnapshot("edit timetable row");
      const next = routine.map((r) => ({ ...r }));
      if (action.newTime !== undefined && action.newTime !== null) next[idx].time = String(action.newTime).trim();
      if (action.newTask !== undefined && action.newTask !== null && String(action.newTask).trim()) {
        next[idx].task = String(action.newTask).trim();
      }
      store.ui.routineDraft = next;
      store.saveRoutineDraft();
      return {
        executed: true,
        emotion: "giggle",
        summaryEn: `Updated timetable block to "${next[idx].task}" (${next[idx].time || "Anytime"})! ⏰`,
        summarySi: `කාලසටහන "${next[idx].task}" ලෙස වෙනස් කළා! ⏰`,
      };
    }

    case "delete_timetable_row": {
      const routine = store.state.routine || [];
      const q = String(action.query || "").trim().toLowerCase();
      const idx =
        typeof action.index === "number" && action.index >= 0 && action.index < routine.length
          ? action.index
          : routine.findIndex(
              (r) =>
                (q && r.task.toLowerCase().includes(q)) ||
                (q && String(r.time || "").toLowerCase().includes(q))
            );
      if (idx < 0) return { executed: false };
      const removed = routine[idx];
      store.saveUndoSnapshot("delete timetable row");
      store.ui.routineDraft = routine.filter((_, i) => i !== idx).map((r) => ({ ...r }));
      store.saveRoutineDraft();
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: `Removed "${removed.task}" from your timetable! 🐾`,
        summarySi: `"${removed.task}" කාලසටහනෙන් ඉවත් කළා! 🐾`,
      };
    }

    case "clear_timetable": {
      store.saveUndoSnapshot("clear timetable");
      store.ui.routineDraft = [];
      store.saveRoutineDraft();
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: "Cleared your Daily Timetable (say Undo anytime to restore it)! 🐾",
        summarySi: "දෛනික කාලසටහන මැකුවා (ආපසු ගන්න ඕනේ නම් Undo කියන්න)! 🐾",
      };
    }

    case "open_timetable_editor": {
      store.openTimetableBuilder();
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: "Opened your Timetable Builder! ⏰",
        summarySi: "කාලසටහන් සැකසුම විවෘත කළා! ⏰",
      };
    }

    case "edit_quick_task": {
      const q = String(action.query || "").trim().toLowerCase();
      const newText = String(action.newText || "").trim();
      const list = store.state.days[today]?.quickTasks || [];
      const qt = list.find((t) => q && t.text.toLowerCase().includes(q));
      if (!qt || !newText) return { executed: false };
      store.editQuickTask(qt.id, newText, today);
      return {
        executed: true,
        emotion: "giggle",
        summaryEn: `Updated task to "${newText}"! ✨`,
        summarySi: `වැඩේ "${newText}" ලෙස වෙනස් කළා! ✨`,
      };
    }

    case "delete_quick_task": {
      const q = String(action.query || "").trim().toLowerCase();
      const list = store.state.days[today]?.quickTasks || [];
      const qt = list.find((t) => q && t.text.toLowerCase().includes(q));
      if (!qt) return { executed: false };
      store.deleteQuickTask(qt.id, today);
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: `Deleted task "${qt.text}"! 🐾`,
        summarySi: `"${qt.text}" වැඩේ මැකුවා! 🐾`,
      };
    }

    case "reset_day_progress": {
      store.resetDayProgress(today);
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: "Reset today's checklist progress! 🔄",
        summarySi: "අද වැඩ ලැයිස්තුව ආරම්භයට ගෙනාවා! 🔄",
      };
    }

    case "delete_habit": {
      const q = String(action.query || "").trim().toLowerCase();
      const hb = (store.state.habits || []).find((h) => q && h.name.toLowerCase().includes(q));
      if (!hb) return { executed: false };
      store.deleteHabit(hb.id);
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: `Removed habit "${hb.name}"! 🐾`,
        summarySi: `"${hb.name}" පුරුද්ද ඉවත් කළා! 🐾`,
      };
    }

    case "toggle_goal_complete": {
      const q = String(action.query || "").trim().toLowerCase();
      const g = (store.state.goals || []).find((x) => q && x.title.toLowerCase().includes(q));
      if (!g) return { executed: false };
      store.toggleGoalComplete(g.id);
      return {
        executed: true,
        emotion: "giggle",
        summaryEn: `Marked goal "${g.title}" ${g.completed ? "completed" : "reopened"}! 🎯`,
        summarySi: `"${g.title}" ඉලක්කය යාවත්කාලීන කළා! 🎯`,
      };
    }

    case "delete_goal": {
      const q = String(action.query || "").trim().toLowerCase();
      const g = (store.state.goals || []).find((x) => q && x.title.toLowerCase().includes(q));
      if (!g) return { executed: false };
      store.deleteGoal(g.id);
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: `Deleted goal "${g.title}"! 🐾`,
        summarySi: `"${g.title}" ඉලක්කය මැකුවා! 🐾`,
      };
    }

    case "edit_transaction": {
      const q = String(action.query || "").trim().toLowerCase();
      const tx = [...(store.state.transactions || [])]
        .reverse()
        .find((t) => q && (t.desc.toLowerCase().includes(q) || String(t.amount) === q));
      if (!tx) return { executed: false };
      const ok = store.updateTransaction(tx.id, {
        desc: action.desc || tx.desc,
        amount: action.amount !== undefined ? Number(action.amount) : tx.amount,
        category: action.category || tx.category,
        date: action.date || tx.date,
      });
      if (!ok) return { executed: false };
      return {
        executed: true,
        emotion: "giggle",
        summaryEn: `Updated transaction "${action.desc || tx.desc}"! 💸`,
        summarySi: `ගනුදෙනුව යාවත්කාලීන කළා! 💸`,
      };
    }

    case "delete_transaction": {
      const q = String(action.query || "").trim().toLowerCase();
      const tx = [...(store.state.transactions || [])]
        .reverse()
        .find((t) => q && (t.desc.toLowerCase().includes(q) || String(t.amount) === q));
      if (!tx) return { executed: false };
      store.deleteTransaction(tx.id);
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: `Removed ${formatLKR(tx.amount)} (${tx.desc})! 💸`,
        summarySi: `${formatLKR(tx.amount)} (${tx.desc}) මැකුවා! 💸`,
      };
    }

    case "set_finance_filter": {
      store.setFinanceMonthFilter(String(action.month || "all"));
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: `Filtered Money view to ${action.month || "all months"}! 💸`,
        summarySi: `මුදල් පෙරහන යාවත්කාලීන කළා! 💸`,
      };
    }

    case "edit_reminder": {
      const q = String(action.query || "").trim().toLowerCase();
      const rem = (store.state.reminders || []).find((r) => q && r.text.toLowerCase().includes(q));
      if (!rem) return { executed: false };
      const at = action.at || (action.inMinutes ? futureIsoInMinutes(action.inMinutes) : rem.at);
      const ok = store.updateReminder(rem.id, { text: action.text || rem.text, at });
      if (!ok) return { executed: false };
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: `Updated reminder "${action.text || rem.text}"! 🔔`,
        summarySi: `මතක් කිරීම යාවත්කාලීන කළා! 🔔`,
      };
    }

    case "complete_reminder": {
      const q = String(action.query || "").trim().toLowerCase();
      const rem = (store.state.reminders || []).find((r) => !r.done && q && r.text.toLowerCase().includes(q));
      if (!rem) return { executed: false };
      store.toggleReminderDone(rem.id);
      return {
        executed: true,
        emotion: "giggle",
        summaryEn: `Completed reminder "${rem.text}"! 🔔`,
        summarySi: `"${rem.text}" මතක් කිරීම ඉවරයි! 🔔`,
      };
    }

    case "snooze_reminder": {
      const q = String(action.query || "").trim().toLowerCase();
      const rem = (store.state.reminders || []).find((r) => !r.done && (!q || r.text.toLowerCase().includes(q)));
      if (!rem) return { executed: false };
      const mins = Math.max(5, Math.min(240, Number(action.minutes) || 15));
      store.snoozeReminder(rem.id, mins);
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: `Snoozed "${rem.text}" for ${mins} minutes! ⏰`,
        summarySi: `"${rem.text}" විනාඩි ${mins}කින් කල් දැම්මා! ⏰`,
      };
    }

    case "delete_reminder": {
      const q = String(action.query || "").trim().toLowerCase();
      const rem = (store.state.reminders || []).find((r) => q && r.text.toLowerCase().includes(q));
      if (!rem) return { executed: false };
      store.deleteReminder(rem.id);
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: `Deleted reminder "${rem.text}"! 🔔`,
        summarySi: `"${rem.text}" මතක් කිරීම මැකුවා! 🔔`,
      };
    }

    case "clear_completed_reminders": {
      store.clearCompletedReminders();
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: "Cleared all completed reminders! ✨",
        summarySi: "ඉවර වුණු මතක් කිරීම් සේරම ඉවත් කළා! ✨",
      };
    }

    case "select_date": {
      const raw = String(action.date || "today").trim().toLowerCase();
      let target = today;
      if (raw === "tomorrow") target = addDays(today, 1);
      else if (raw === "yesterday") target = addDays(today, -1);
      else if (isValidDateKey(raw)) target = raw;
      store.selectDate(target);
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: `Switched view to ${target}! 📅`,
        summarySi: `${target} දිනයට මාරු කළා! 📅`,
      };
    }

    case "shift_calendar": {
      const delta = Number(action.delta) >= 0 ? 1 : -1;
      store.shiftCalendarMonth(delta);
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: delta > 0 ? "Moved calendar to next month! 📅" : "Moved calendar to previous month! 📅",
        summarySi: delta > 0 ? "ඊළඟ මාසයට මාරු කළා! 📅" : "පසුගිය මාසයට මාරු කළා! 📅",
      };
    }

    case "go_back": {
      store.goBack();
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: "Went back to your previous screen! ↩",
        summarySi: "කලින් පිටුවට ආපසු ගියා! ↩",
      };
    }

    case "update_profile": {
      store.updateProfile({
        name: action.name !== undefined ? action.name : store.state.profile.name,
        targetYear: action.targetYear !== undefined ? action.targetYear : store.state.profile.targetYear,
        waterGoal: action.waterGoal !== undefined ? action.waterGoal : store.state.profile.waterGoal,
        ambientMotion: action.ambientMotion !== undefined ? action.ambientMotion : store.state.profile.ambientMotion,
        mobileDensity: action.mobileDensity !== undefined ? action.mobileDensity : store.state.profile.mobileDensity,
      });
      return {
        executed: true,
        emotion: "giggle",
        summaryEn: "Updated your app settings! ✨",
        summarySi: "ඔයාගේ සැකසුම් යාවත්කාලීන කළා! ✨",
      };
    }

    case "set_cat_pose": {
      store.setCatPose(String(action.pose || "perched"));
      return {
        executed: true,
        emotion: "purring",
        summaryEn: "Changed Luka's pose! 🐾",
        summarySi: "ලූකාගේ ඉරියව්ව වෙනස් කළා! 🐾",
      };
    }

    case "bring_carryover": {
      const moved = store.bringCarryoverTasksToToday();
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: moved > 0 ? `Pulled ${moved} carryover task(s) to today! 🐾` : "No unfinished carryover tasks left! ✨",
        summarySi: moved > 0 ? `පෙර ඉතිරි වැඩ ${moved} ක් අදට ගෙනාවා! 🐾` : "ඉතිරි වැඩ කිසිවක් නැහැ! ✨",
      };
    }

    case "navigate": {
      const page = VALID_PAGES[String(action.page || "").toLowerCase()] || action.page;
      if (!page) return { executed: false };
      store.navigate(page);
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: `Opened ${page} for you! 🐾`,
        summarySi: `${page} පිටුව විවෘත කළා! 🐾`,
      };
    }

    case "refresh_weather": {
      store.loadWeather(true);
      return {
        executed: true,
        emotion: "friendly",
        summaryEn: "Checking live weather outside your window! 🌤️",
        summarySi: "දැන් කාලගුණය පරීක්ෂා කරනවා! 🌤️",
      };
    }

    case "sleep_luka": {
      spiritCtrl?.setSleepMode?.(true);
      return { executed: true, emotion: "sleeping", summaryEn: "Zzz… sweet dreams! 💤", summarySi: "සුභ රාත්‍රියක්… නිදාගන්නවා! 💤" };
    }

    case "wake_luka": {
      spiritCtrl?.setSleepMode?.(false);
      return { executed: true, emotion: "giggle", summaryEn: "Wide awake! 🐾", summarySi: "ඔන්න ඇහැරුණා! 🐾" };
    }

    case "undo": {
      const ok = store.undoLastAction();
      return {
        executed: ok,
        emotion: "friendly",
        summaryEn: ok ? "Undid the last change! ↩" : "Nothing to undo right now!",
        summarySi: ok ? "අවසන් වෙනස්කම ආපසු ගත්තා! ↩" : "ආපසු ගන්න දෙයක් නැහැ!",
      };
    }

    default:
      return { executed: false };
  }
}

/**
 * Executes a batch of one or more Luka agent actions cleanly in sequence (up to 6 actions per turn).
 */
export function executeLukaActionBatch(actions, store, spiritCtrl = null) {
  const list = Array.isArray(actions) ? actions.slice(0, 6) : actions ? [actions] : [];
  const executedTypes = [];
  let lastRes = null;
  for (const act of list) {
    if (!act || !act.type || act.type === "none") continue;
    const res = executeLukaAgentAction(act, store, spiritCtrl);
    if (res.executed) {
      executedTypes.push(act.type);
      lastRes = res;
    }
  }
  return {
    executed: executedTypes.length > 0,
    executedTypes,
    lastResult: lastRes,
  };
}

/**
 * Proactive Activity & Mistake Watcher (APK Hidden Assistant):
 * Inspects mutations & validation errors so Luka warns the user kindly if they made a mistake!
 */
export function inspectUserActivityIssue(prevSnapshot, nextState, ui, lang = "en") {
  const si = lang === "si";
  const today = ui?.today || formatDateKey(new Date());

  // 1. Check newly added duplicate quick task today
  const nextTasks = nextState.days?.[today]?.quickTasks || [];
  if (prevSnapshot && typeof prevSnapshot.quickTasksToday === "number" && nextTasks.length > prevSnapshot.quickTasksToday) {
    const latest = nextTasks[nextTasks.length - 1];
    const dupes = nextTasks.filter(
      (t) => t.text.trim().toLowerCase() === latest?.text?.trim().toLowerCase()
    );
    if (dupes.length > 1) {
      return {
        emotion: "giggle",
        text: si
          ? `හේයි! මගේ පූස් ඇස් දෙකට "${latest.text}" දෙපාරක් පේනවා — එකම වැඩේ දෙපාරක් දැම්මාද? 😼`
          : `Wait— my silly cat eyes see double! You already added "${latest.text}" today — wanna delete one? 😼`,
      };
    }
  }

  // 2. Check newly added reminder accidentally set in the past
  const nextRems = nextState.reminders || [];
  if (prevSnapshot && typeof prevSnapshot.remCount === "number" && nextRems.length > prevSnapshot.remCount) {
    const latest = nextRems[nextRems.length - 1];
    const ms = new Date(latest?.at).getTime();
    if (Number.isFinite(ms) && ms < Date.now() - 60000) {
      return {
        emotion: "bothering",
        text: si
          ? `හෝව් ටයිම් ට්‍රැවලර්! "${latest.text}" මතක් කිරීමේ වෙලාව දැනටමත් පහුවෙලා — ඒක Edit කරලා අලුත් වෙලාවක් දාන්න! ⏰`
          : `Whoa time-traveler! "${latest.text}" is set in the past — tap Edit to pick a future time! ⏰`,
      };
    }
  }

  // 3. Check newly added goal with an already-past deadline
  const nextGoals = nextState.goals || [];
  if (prevSnapshot && typeof prevSnapshot.goalCount === "number" && nextGoals.length > prevSnapshot.goalCount) {
    const latest = nextGoals[nextGoals.length - 1];
    if (latest?.deadline && diffDays(today, latest.deadline) < 0) {
      return {
        emotion: "bothering",
        text: si
          ? `පොඩ්ඩක් බලන්න! "${latest.title}" ඉලක්කයේ අවසන් දිනය අතීතයේ දවසක් — අනාගත දිනයක් දාගන්න! 🎯`
          : `Psst… "${latest.title}" has a deadline already in the past! Tap Edit to pick a future 2027 date! 🎯`,
      };
    }
  }

  // 4. Check newly added huge LKR expense (> Rs. 25,000 in one entry -> warn against accidental extra zero!)
  const nextTxs = nextState.transactions || [];
  if (prevSnapshot && typeof prevSnapshot.txCount === "number" && nextTxs.length > prevSnapshot.txCount) {
    const latest = nextTxs[nextTxs.length - 1];
    if (latest?.type === "expense" && Number(latest.amount) >= 25000) {
      return {
        emotion: "bothering",
        text: si
          ? `අම්මෝ! ${formatLKR(latest.amount)} ක් ලොකු වියදමක්නේ — අමතර බිංදුවක් වැරදිලා වැදුණද කියලා පොඩ්ඩක් බලන්න! 💸👀`
          : `WHOA!! ${formatLKR(latest.amount)} in one go — double-check you didn't type an extra zero by mistake! 💸👀`,
      };
    }
  }

  // 5. Check duplicate time slots in Daily Timetable right after saving
  const routine = nextState.routine || [];
  if (prevSnapshot && typeof prevSnapshot.routineCount === "number" && routine.length > 1 && routine.length !== prevSnapshot.routineCount) {
    const seen = new Set();
    for (const r of routine) {
      const t = String(r.time || "").trim().toLowerCase();
      if (!t) continue;
      if (seen.has(t)) {
        return {
          emotion: "giggle",
          text: si
            ? `හිහී! එකම වෙලාවට (${r.time}) වැඩ දෙකක් දාලා — පූසෙකුටවත් එකපාර තැන් දෙකක ඉන්න බැහැ! 🐾`
            : `Hehe two timetable blocks at the exact same time (${r.time})? Even a witch cat can't clone you! 🐾`,
        };
      }
      seen.add(t);
    }
  }

  return null;
}

export function formatMistakeCoachReply(errorMsg, lang = "en") {
  const clean = String(errorMsg || "").trim();
  if (!clean) return null;
  if (lang === "si" || detectUserLanguage(clean) === "si") {
    return `පොඩ්ඩක් වැරදුණා වගේ! ${clean} — කලබල වෙන්න එපා, ආයෙත් හරියට දාමු! 🐾`;
  }
  return `Oops, tiny hiccup! ${clean} — no stress, Luka's got your back! 🐾`;
}
