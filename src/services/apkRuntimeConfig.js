/**
 * Default empty runtime config committed to Git (public website & repo stay 100% key-free!).
 * Uses LIVE-VERIFIED HTTP-200 frontier NVIDIA NIM models:
 * - Primary English & Open-World Agent: `nvidia/nemotron-3-ultra-550b-a55b` (550B frontier powerhouse!)
 * - Primary Sinhala / Singlish: `qwen/qwen4-35b-a3b` (fluent natural Sri Lankan Sinhala + JSON!)
 * - Fallback: `nvidia/nemotron-3.5-super-vl-120b-a12b` (120B Super)
 */

export const APK_AI_CONFIG = {
  nvidiaApiKey: "",
  model: "nvidia/nemotron-3-ultra-550b-a55b",
  sinhalaModel: "qwen/qwen4-35b-a3b",
  fallbackModel: "nvidia/nemotron-3.5-super-vl-120b-a12b",
};
