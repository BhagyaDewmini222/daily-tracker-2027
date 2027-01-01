/**
 * Local-first persistence (localStorage), pre-import rollback snapshot,
 * cross-tab sync subscription, and weather session cache (sessionStorage).
 */

import { createDefaultState, migrateAndSanitizeState } from "../domain/schema.js";
import { isValidDateKey } from "../utils/date.js";

export const STORAGE_KEY = "my2027_workspace_v2";
const PRE_IMPORT_KEY = "my2027_pre_import_backup_v2";
const WEATHER_CACHE_KEY = "my2027_weather_cache_v1";
const WEATHER_TTL_MS = 15 * 60 * 1000;

function hasLocalStorage() {
  try {
    return typeof localStorage !== "undefined" && localStorage !== null;
  } catch {
    return false;
  }
}

function hasSessionStorage() {
  try {
    return typeof sessionStorage !== "undefined" && sessionStorage !== null;
  } catch {
    return false;
  }
}

function tryMigrateLegacyLocalKeys() {
  if (!hasLocalStorage()) return null;
  const legacyDays = {};
  let foundAny = false;
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith("my2027_")) continue;
    const suffix = key.slice("my2027_".length);
    if (!isValidDateKey(suffix)) continue;
    try {
      const done = JSON.parse(localStorage.getItem(key) || "[]");
      if (Array.isArray(done) && done.length) {
        legacyDays[suffix] = { tasks: done, done, reflection: "" };
        foundAny = true;
      }
    } catch {
      // ignore corrupted legacy key
    }
  }
  return foundAny ? migrateAndSanitizeState({ days: legacyDays }) : null;
}

export function loadLocalWorkspace() {
  if (!hasLocalStorage()) return createDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return migrateAndSanitizeState(JSON.parse(raw));
    }
    const migrated = tryMigrateLegacyLocalKeys();
    if (migrated) {
      saveLocalWorkspace(migrated);
      return migrated;
    }
  } catch (err) {
    console.warn("Could not parse local workspace; starting fresh.", err);
  }
  return createDefaultState();
}

export function saveLocalWorkspace(state) {
  if (!hasLocalStorage()) return { ok: false, error: "localStorage unavailable" };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || "Storage quota exceeded" };
  }
}

export function clearLocalWorkspace() {
  if (!hasLocalStorage()) return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function savePreImportSnapshot(state) {
  if (!hasLocalStorage()) return false;
  try {
    localStorage.setItem(PRE_IMPORT_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function hasPreImportSnapshot() {
  if (!hasLocalStorage()) return false;
  try {
    return Boolean(localStorage.getItem(PRE_IMPORT_KEY));
  } catch {
    return false;
  }
}

export function popPreImportSnapshot() {
  if (!hasLocalStorage()) return null;
  try {
    const raw = localStorage.getItem(PRE_IMPORT_KEY);
    if (!raw) return null;
    localStorage.removeItem(PRE_IMPORT_KEY);
    return migrateAndSanitizeState(JSON.parse(raw));
  } catch {
    return null;
  }
}

/**
 * Listens for workspace changes made in other browser tabs so multiple open tabs stay in sync.
 */
export function subscribeCrossTabStorage(onExternalState) {
  if (typeof window === "undefined") return () => {};
  const handler = (event) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return;
    try {
      const parsed = migrateAndSanitizeState(JSON.parse(event.newValue));
      onExternalState(parsed);
    } catch {
      // ignore corrupted external payload
    }
  };
  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
}

const COORDS_CACHE_KEY = "my2027_last_coords_v1";

export function loadWeatherCache() {
  const raw =
    (hasLocalStorage() && localStorage.getItem(WEATHER_CACHE_KEY)) ||
    (hasSessionStorage() && sessionStorage.getItem(WEATHER_CACHE_KEY)) ||
    null;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.fetchedAt !== "number") return null;
    if (Date.now() - parsed.fetchedAt > WEATHER_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveWeatherCache(weatherObj) {
  const json = JSON.stringify(weatherObj);
  if (hasLocalStorage()) {
    try {
      localStorage.setItem(WEATHER_CACHE_KEY, json);
    } catch {
      // ignore quota error
    }
  }
  if (hasSessionStorage()) {
    try {
      sessionStorage.setItem(WEATHER_CACHE_KEY, json);
    } catch {
      // ignore
    }
  }
}

export function loadSavedCoordinates() {
  if (!hasLocalStorage()) return null;
  try {
    const raw = localStorage.getItem(COORDS_CACHE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (typeof p?.lat === "number" && typeof p?.lon === "number") return p;
    return null;
  } catch {
    return null;
  }
}

export function saveSavedCoordinates(coords) {
  if (!hasLocalStorage() || !coords) return;
  try {
    localStorage.setItem(
      COORDS_CACHE_KEY,
      JSON.stringify({
        lat: Number(coords.lat),
        lon: Number(coords.lon),
        city: String(coords.city || "").slice(0, 60),
        savedAt: Date.now(),
      })
    );
  } catch {
    // ignore
  }
}
