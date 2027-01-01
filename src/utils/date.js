/**
 * Timezone-safe local calendar date utilities (YYYY-MM-DD keys).
 * All date arithmetic uses local noon to prevent DST / UTC off-by-one bugs.
 */

const DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_KEY_RE = /^\d{4}-\d{2}$/;

export function isValidDateKey(key) {
  if (typeof key !== "string" || !DATE_KEY_RE.test(key)) return false;
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function isValidMonthKey(key) {
  if (typeof key !== "string" || !MONTH_KEY_RE.test(key)) return false;
  const [, m] = key.split("-").map(Number);
  return m >= 1 && m <= 12;
}

export function formatDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayKey(now = new Date()) {
  return formatDateKey(now);
}

export function parseDateKey(key) {
  if (!isValidDateKey(key)) return null;
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}

export function addDays(key, delta) {
  const dt = parseDateKey(key);
  if (!dt) return null;
  dt.setDate(dt.getDate() + delta);
  return formatDateKey(dt);
}

/**
 * Signed integer difference in calendar days: (keyB - keyA).
 */
export function diffDays(keyA, keyB) {
  const a = parseDateKey(keyA);
  const b = parseDateKey(keyB);
  if (!a || !b) return 0;
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / 86400000);
}

export function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInYear(year) {
  return isLeapYear(year) ? 366 : 365;
}

export function daysInMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function getMonthKey(dateKey) {
  return isValidDateKey(dateKey) ? dateKey.slice(0, 7) : todayKey().slice(0, 7);
}

export function dayOfYear(dateKey, targetYear = 2027) {
  const start = `${targetYear}-01-01`;
  const total = daysInYear(targetYear);
  const d = diffDays(start, dateKey) + 1;
  return Math.max(0, Math.min(total, d));
}

/**
 * Days remaining in targetYear from refDateKey (inclusive of refDateKey if within year).
 * E.g. on 2027-01-01 => 365 days left until 2028-01-01; on 2027-12-31 => 1; on 2028-01-01 => 0.
 */
export function daysLeftInYear(refDateKey = todayKey(), targetYear = 2027) {
  const nextYearStart = `${targetYear + 1}-01-01`;
  return Math.max(0, diffDays(refDateKey, nextYearStart));
}

export function getLastNDays(n, refDateKey = todayKey()) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    out.push(addDays(refDateKey, -i));
  }
  return out;
}

export function getMonthDateKeys(year, monthIndex) {
  const count = daysInMonth(year, monthIndex);
  const m = String(monthIndex + 1).padStart(2, "0");
  return Array.from({ length: count }, (_, i) => `${year}-${m}-${String(i + 1).padStart(2, "0")}`);
}

export function isPastDate(dateKey, refDateKey = todayKey()) {
  return diffDays(dateKey, refDateKey) > 0;
}

export function formatReadableDate(dateKey) {
  const dt = parseDateKey(dateKey);
  if (!dt) return String(dateKey || "");
  return dt.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function formatShortDate(dateKey) {
  const dt = parseDateKey(dateKey);
  if (!dt) return String(dateKey || "");
  return dt.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatShortWeekday(dateKey) {
  const dt = parseDateKey(dateKey);
  if (!dt) return "";
  return dt.toLocaleDateString(undefined, { weekday: "short" });
}

export function formatMonthTitle(year, monthIndex) {
  return new Date(year, monthIndex, 1, 12, 0, 0).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
}

export function msUntilNextMidnight(now = new Date()) {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
  return Math.max(1000, next.getTime() - now.getTime());
}
