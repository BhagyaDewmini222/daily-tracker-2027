/**
 * Bulletproof Mobile & Android APK Weather Service (Open-Meteo API + 15-min Persistent Cache).
 * 4-Tier Location Resolution Waterfall (works indoors, on Android APK, iOS Safari & Desktop!):
 *   1. Native Capacitor Geolocation (requests Android runtime location permission cleanly)
 *   2. Browser Geolocation API (fast network/coarse fix, 10s timeout)
 *   3. Cached last-known coordinates (`localStorage`)
 *   4. Zero-key HTTPS IP-location fallback (`https://ipwho.is/`) so weather STILL works
 *      gracefully even if GPS is turned off or indoors!
 */

import {
  getNativeCurrentCoordinates,
  getNativeLocationPermission,
  isNativeAndroidApk,
  requestNativeLocationPermission,
} from "./nativeAndroid.js";
import {
  loadSavedCoordinates,
  loadWeatherCache,
  saveSavedCoordinates,
  saveWeatherCache,
} from "./storage.js";

const WMO_LABELS = {
  0: "Clear sky ☀️",
  1: "Mostly clear 🌤️",
  2: "Partly cloudy ⛅",
  3: "Overcast ☁️",
  45: "Fog 🌫️",
  48: "Fog 🌫️",
  51: "Light drizzle 🌦️",
  53: "Drizzle 🌦️",
  55: "Heavy drizzle 🌧️",
  61: "Light rain 🌧️",
  63: "Rain 🌧️",
  65: "Heavy rain 🌧️",
  71: "Light snow 🌨️",
  73: "Snow 🌨️",
  75: "Heavy snow ❄️",
  80: "Rain showers 🌦️",
  81: "Rain showers 🌧️",
  82: "Heavy showers ⛈️",
  95: "Thunderstorm ⛈️",
  96: "Thunderstorm ⛈️",
  99: "Thunderstorm ⛈️",
};

export function getInitialWeatherState() {
  const cached = loadWeatherCache();
  if (cached) {
    return { status: "ready", data: cached, error: "" };
  }
  return { status: "idle", data: null, error: "" };
}

function getBrowserPosition(options) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("Location is not supported by this browser."));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

export async function getLocationPermissionStatus() {
  if (isNativeAndroidApk()) {
    return getNativeLocationPermission();
  }
  if (typeof navigator === "undefined" || !navigator.geolocation) return "unsupported";
  try {
    if (navigator.permissions?.query) {
      const st = await navigator.permissions.query({ name: "geolocation" });
      return st?.state || "prompt";
    }
  } catch {
    // Safari doesn't always expose geolocation in permissions.query
  }
  return "prompt";
}

export async function requestLocationPermissionForWeather() {
  if (isNativeAndroidApk()) {
    return requestNativeLocationPermission();
  }
  if (typeof navigator === "undefined" || !navigator.geolocation) return "unsupported";
  try {
    const pos = await getBrowserPosition({
      enableHighAccuracy: false,
      timeout: 9000,
      maximumAge: 600000,
    });
    if (pos?.coords) {
      saveSavedCoordinates({ lat: pos.coords.latitude, lon: pos.coords.longitude });
    }
    return "granted";
  } catch (err) {
    return err?.code === 1 ? "denied" : "prompt";
  }
}

async function fetchIpFallbackCoordinates(fetchFn = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetchFn("https://ipwho.is/", { signal: controller.signal });
    if (!res.ok) return null;
    const json = await res.json();
    if (json?.success === false) return null;
    const lat = Number(json?.latitude);
    const lon = Number(json?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    return {
      lat,
      lon,
      city: String(json?.city || json?.region || "").trim(),
      source: "ip-fallback",
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Resolves coordinates cleanly via Native Android GPS -> Browser GPS -> Cached Coords -> IP Fallback.
 */
export async function resolveUserCoordinates({ fetchFn = fetch } = {}) {
  // 1. Native Android Capacitor Geolocation (prompts Android OS runtime permission cleanly!)
  if (isNativeAndroidApk()) {
    try {
      const nativePos = await getNativeCurrentCoordinates();
      if (nativePos) {
        saveSavedCoordinates(nativePos);
        return nativePos;
      }
    } catch {
      // Fall through cleanly to cached coords / IP fallback!
    }
  } else {
    // 2. Standard Mobile/Desktop Browser Geolocation
    try {
      const pos = await getBrowserPosition({
        enableHighAccuracy: false,
        timeout: 9000,
        maximumAge: 600000,
      });
      if (pos?.coords) {
        const coords = {
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          city: "",
          source: "browser-gps",
        };
        saveSavedCoordinates(coords);
        return coords;
      }
    } catch {
      // Fall through to cached coords / IP fallback!
    }
  }

  // 3. Cached last-known coordinates in localStorage
  const cached = loadSavedCoordinates();
  if (cached) {
    return { ...cached, source: "cached-gps" };
  }

  // 4. Zero-key HTTPS IP Geolocation fallback (works indoors or when GPS is disabled!)
  const ipCoords = await fetchIpFallbackCoordinates(fetchFn);
  if (ipCoords) {
    saveSavedCoordinates(ipCoords);
    return ipCoords;
  }

  return null;
}

export async function fetchLocalWeather({ forceRefresh = false, fetchFn = fetch } = {}) {
  if (!forceRefresh) {
    const cached = loadWeatherCache();
    if (cached) return { status: "ready", data: cached, error: "" };
  }

  const coords = await resolveUserCoordinates({ fetchFn });
  if (!coords) {
    return {
      status: "error",
      data: null,
      error: "Could not detect location. Enable Location permission or check your internet.",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(coords.lat)}` +
      `&longitude=${encodeURIComponent(coords.lon)}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=auto`;

    const res = await fetchFn(url, { signal: controller.signal });
    if (!res.ok) throw new Error("Weather service unavailable");
    const json = await res.json();
    const cur = json?.current;
    if (!cur) throw new Error("Unexpected weather response");

    const data = {
      tempC: Math.round(cur.temperature_2m),
      feelsLikeC: Math.round(cur.apparent_temperature),
      humidity: Math.round(cur.relative_humidity_2m),
      windKmh: Math.round(cur.wind_speed_10m ?? 0),
      description: WMO_LABELS[cur.weather_code] || "Current conditions 🌤️",
      city: coords.city || "",
      source: coords.source || "gps",
      fetchedAt: Date.now(),
    };

    saveWeatherCache(data);
    return { status: "ready", data, error: "" };
  } catch (err) {
    return {
      status: "error",
      data: null,
      error:
        err?.name === "AbortError"
          ? "Weather request timed out. Tap to retry."
          : "Could not load weather. Check your internet connection.",
    };
  } finally {
    clearTimeout(timer);
  }
}
