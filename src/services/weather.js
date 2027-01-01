/**
 * Local weather service (Geolocation + Open-Meteo API) with 15-minute session caching
 * so UI re-renders never wipe loaded weather data.
 */

import { loadWeatherCache, saveWeatherCache } from "./storage.js";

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

function getCurrentPosition(options) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject(new Error("Location is not supported by this browser."));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

export async function fetchLocalWeather({ forceRefresh = false } = {}) {
  if (!forceRefresh) {
    const cached = loadWeatherCache();
    if (cached) return { status: "ready", data: cached, error: "" };
  }

  let position;
  try {
    position = await getCurrentPosition({
      enableHighAccuracy: false,
      timeout: 12000,
      maximumAge: 600000,
    });
  } catch (geoErr) {
    const denied = geoErr?.code === 1;
    return {
      status: "error",
      data: null,
      error: denied
        ? "Location permission denied. Enable location in browser settings."
        : "Could not determine your location. Try again.",
    };
  }

  const lat = position.coords.latitude;
  const lon = position.coords.longitude;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);

  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}` +
      `&longitude=${encodeURIComponent(lon)}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=auto`;

    const res = await fetch(url, { signal: controller.signal });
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
          ? "Weather request timed out. Try again."
          : "Could not load weather. Check your connection.",
    };
  } finally {
    clearTimeout(timer);
  }
}
