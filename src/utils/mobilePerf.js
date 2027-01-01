/**
 * Adaptive Mobile Performance Tier Detector (Budget Phones -> Flagship Devices).
 * Automatically profiles device RAM, CPU cores, Save-Data header, reduced-motion preference,
 * and viewport size so EVERY mobile device runs smoothly at locked frame rates.
 *
 * Tiers:
 * - "lite"     : Budget/low-RAM phones (<= 4 GB RAM or <= 4 cores), Save-Data, or reduced motion
 * - "balanced" : Standard mid-range mobile phones (<= 960px viewport)
 * - "high"     : Desktops & high-spec tablets/flagships
 */

export function detectMobilePerformanceTier(env = {}) {
  const pref = env.userPref || "auto";
  if (pref === "lite" || pref === "balanced" || pref === "high") return pref;

  const nav = env.navigator ?? (typeof navigator !== "undefined" ? navigator : {});
  const win = env.window ?? (typeof window !== "undefined" ? window : {});

  const reducedMotion =
    typeof env.reducedMotion === "boolean"
      ? env.reducedMotion
      : Boolean(win.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  const saveData = Boolean(nav.connection?.saveData);
  const deviceMemory = Number(nav.deviceMemory) || 0;
  const cores = Number(nav.hardwareConcurrency) || 0;
  const width = Number(env.innerWidth ?? win.innerWidth) || 1024;
  const coarsePointer =
    typeof env.coarsePointer === "boolean"
      ? env.coarsePointer
      : Boolean(win.matchMedia?.("(pointer: coarse)")?.matches);

  if (
    reducedMotion ||
    saveData ||
    (deviceMemory > 0 && deviceMemory <= 4) ||
    (cores > 0 && cores <= 4 && (width <= 960 || coarsePointer))
  ) {
    return "lite";
  }

  if (width <= 960 || coarsePointer) {
    return "balanced";
  }

  return "high";
}

export function applyPerformanceTierToDom(tier) {
  if (typeof document === "undefined") return tier;
  document.documentElement.dataset.perf = tier;
  return tier;
}
