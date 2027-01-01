/**
 * Default empty runtime config committed to Git (public website & repo stay 100% key-free!).
 * Uses LIVE-VERIFIED HTTP-200 NVIDIA NIM flagship models for bilingual English + Sinhala + agentic control.
 */

export const APK_AI_CONFIG = {
  nvidiaApiKey: "",
  model: "qwen/qwen4-35b-a3b",
  sinhalaModel: "qwen/qwen4-35b-a3b",
  fallbackModel: "nvidia/nemotron-3.5-super-vl-120b-a12b",
  tertiaryModel: "nvidia/nemotron-3-ultra-550b-a55b",
};
