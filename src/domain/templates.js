/**
 * Restored & enhanced daily timetable templates (including original MY 2027 A/L schedule).
 */

import { uid } from "../utils/format.js";

export const TIMETABLE_TEMPLATES = {
  al_original: {
    label: "A/L Focus (Original MY 2027)",
    items: [
      { time: "05:30 AM", task: "Wake up" },
      { time: "05:30–05:50 AM", task: "Meditation 🧘" },
      { time: "05:50–06:30 AM", task: "Workout 🏋️" },
      { time: "06:30–07:30 AM", task: "Breakfast & Get Ready" },
      { time: "07:30–09:30 AM", task: "A/L Study – Session 1 📚" },
      { time: "09:30–10:00 AM", task: "Morning Break" },
      { time: "10:00 AM–12:00 PM", task: "A/L Study – Session 2 📚" },
      { time: "12:00–01:00 PM", task: "Lunch & Rest" },
      { time: "01:00–02:00 PM", task: "English Learning 🇬🇧" },
      { time: "02:00–03:30 PM", task: "A/L Study – Session 3 📚" },
      { time: "03:30–04:00 PM", task: "Afternoon Break" },
      { time: "04:00–05:30 PM", task: "Martial Arts 🥋" },
      { time: "05:30–06:30 PM", task: "Shower & Dinner" },
      { time: "06:30–08:00 PM", task: "BIA Brand 🐍" },
      { time: "08:00–08:30 PM", task: "A/L Revision ✍️" },
      { time: "08:30–09:00 PM", task: "Meditation & Relax" },
      { time: "09:00 PM", task: "Sleep 🌙" },
    ],
  },
  student: {
    label: "Student Study Day",
    items: [
      { time: "06:00 AM", task: "Wake up & get ready" },
      { time: "07:00 AM", task: "Breakfast" },
      { time: "08:00 AM", task: "Study session 1" },
      { time: "10:00 AM", task: "Short break" },
      { time: "10:30 AM", task: "Study session 2" },
      { time: "01:00 PM", task: "Lunch & rest" },
      { time: "02:00 PM", task: "Assignments / revision" },
      { time: "04:00 PM", task: "Exercise or walk" },
      { time: "06:00 PM", task: "English practice" },
      { time: "08:00 PM", task: "Review today's lessons" },
      { time: "10:00 PM", task: "Prepare for sleep" },
    ],
  },
  university: {
    label: "University Schedule",
    items: [
      { time: "06:30 AM", task: "Wake up & morning routine" },
      { time: "08:00 AM", task: "Classes / lectures" },
      { time: "12:00 PM", task: "Lunch" },
      { time: "01:00 PM", task: "Study / library" },
      { time: "03:00 PM", task: "Assignments / projects" },
      { time: "05:00 PM", task: "Break & exercise" },
      { time: "07:00 PM", task: "Revision" },
      { time: "09:00 PM", task: "Plan tomorrow" },
    ],
  },
  office: {
    label: "Office / 9-to-5",
    items: [
      { time: "06:00 AM", task: "Wake up & get ready" },
      { time: "07:00 AM", task: "Breakfast / commute" },
      { time: "09:00 AM", task: "Work session 1" },
      { time: "11:00 AM", task: "Short break" },
      { time: "01:00 PM", task: "Lunch" },
      { time: "02:00 PM", task: "Work session 2" },
      { time: "05:30 PM", task: "Finish work / commute" },
      { time: "07:00 PM", task: "Personal time" },
      { time: "09:30 PM", task: "Prepare for tomorrow" },
    ],
  },
  freelancer: {
    label: "Freelancer / Deep Work",
    items: [
      { time: "07:00 AM", task: "Morning routine" },
      { time: "08:00 AM", task: "Plan priorities" },
      { time: "09:00 AM", task: "Deep work session 1" },
      { time: "11:00 AM", task: "Break" },
      { time: "11:30 AM", task: "Client work" },
      { time: "01:00 PM", task: "Lunch" },
      { time: "02:00 PM", task: "Deep work session 2" },
      { time: "04:00 PM", task: "Learning / skill building" },
      { time: "06:00 PM", task: "Admin & messages" },
      { time: "08:00 PM", task: "Relax" },
    ],
  },
  business: {
    label: "Business / Brand Builder",
    items: [
      { time: "06:00 AM", task: "Morning routine" },
      { time: "07:00 AM", task: "Plan business priorities" },
      { time: "08:00 AM", task: "Orders & customer messages" },
      { time: "10:00 AM", task: "Product / service work" },
      { time: "01:00 PM", task: "Lunch" },
      { time: "02:00 PM", task: "Marketing & content" },
      { time: "04:00 PM", task: "Finance / inventory" },
      { time: "06:00 PM", task: "Review business progress" },
      { time: "08:00 PM", task: "Personal time" },
    ],
  },
  fitness: {
    label: "Health & Fitness",
    items: [
      { time: "06:00 AM", task: "Wake up & hydrate" },
      { time: "06:30 AM", task: "Workout / yoga" },
      { time: "07:30 AM", task: "Breakfast" },
      { time: "09:00 AM", task: "Work / study" },
      { time: "01:00 PM", task: "Lunch" },
      { time: "03:00 PM", task: "Walk / movement break" },
      { time: "06:00 PM", task: "Stretching" },
      { time: "07:00 PM", task: "Prepare healthy dinner" },
      { time: "09:30 PM", task: "Relax & sleep routine" },
    ],
  },
  blank: {
    label: "Blank Timetable",
    items: [],
  },
};

export function instantiateTemplate(templateKey) {
  const tpl = TIMETABLE_TEMPLATES[templateKey];
  if (!tpl) return [];
  return tpl.items.map((item) => ({
    id: uid("rt"),
    time: item.time,
    task: item.task,
  }));
}

export const MOOD_OPTIONS = [
  { id: "Amazing 😍", label: "Amazing", emoji: "😍", score: 5 },
  { id: "Happy 😊", label: "Happy", emoji: "😊", score: 4 },
  { id: "Okay 🙂", label: "Okay", emoji: "🙂", score: 3 },
  { id: "Tired 😴", label: "Tired", emoji: "😴", score: 2 },
  { id: "Sad 🥺", label: "Sad", emoji: "🥺", score: 1 },
  { id: "Stressed 😣", label: "Stressed", emoji: "😣", score: 1 },
];

export const EXPENSE_CATEGORIES = [
  "Food & Drink",
  "Transport",
  "Study & Books",
  "Health & Fitness",
  "Shopping",
  "Bills & Data",
  "Business / Brand",
  "Other",
];

export const INCOME_CATEGORIES = [
  "Allowance",
  "Salary",
  "Freelance",
  "Business / Brand",
  "Gift",
  "Other",
];

export const DAILY_QUOTES = [
  "Small steps still move you forward.",
  "Discipline is choosing what you want most over what you want now.",
  "Consistency beats intensity every single time.",
  "Your 2027 self is built by what you finish today.",
  "One focused hour beats five distracted ones.",
  "Quiet progress is still real progress.",
  "Show up even on the low-energy days.",
];

export function quoteForDate(dateKey) {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  return DAILY_QUOTES[hash % DAILY_QUOTES.length];
}
