/**
 * Default empty runtime config committed to Git (public website & repo stay 100% key-free!).
 * Uses verified live NVIDIA NIM flagship models for bilingual English + Sinhala + agentic control.
 */

export const APK_AI_CONFIG = {
  nvidiaApiKey: "",
  model: "qwen/qwen4-35b-a3b",
  sinhalaModel: "google/gemma-3-12b-it",
  fallbackModel: "nvidia/nemotron-3.5-lightning-30b-a3b",
};
