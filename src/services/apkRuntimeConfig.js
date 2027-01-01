/**
 * Default empty runtime config committed to Git (public website & repo stay 100% key-free!).
 * During GitHub Actions APK builds, `scripts/sync-www.mjs` generates a populated copy
 * ONLY inside the git-ignored `www/` staging folder for the private AI Android APK.
 */

export const APK_AI_CONFIG = {
  nvidiaApiKey: "",
  model: "meta/llama-3.3-70b-instruct",
  fallbackModel: "meta/llama-3.1-8b-instruct",
};
