/**
 * Copies ONLY the lightweight production web app files into `www/` for Capacitor Android bundling.
 * Keeps the APK ultra-lightweight (~3-5 MB) by excluding tests/, UIs/, .agents/, and node_modules/.
 */

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const OUT = path.join(ROOT, "www");

const INCLUDE = [
  "index.html",
  "manifest.webmanifest",
  "favicon.svg",
  "sw.js",
  "icons",
  "styles",
  "src",
];

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

let fileCount = 0;
let totalBytes = 0;

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.copyFileSync(src, dest);
    fileCount += 1;
    totalBytes += stat.size;
  }
}

for (const item of INCLUDE) {
  const srcPath = path.join(ROOT, item);
  if (fs.existsSync(srcPath)) {
    copyRecursive(srcPath, path.join(OUT, item));
  }
}

// Inject optional NVIDIA_API_KEY ONLY into the Android APK staging bundle (`www/`),
// NEVER touching `src/` or Git!
const injectedNvidiaKey = String(process.env.NVIDIA_API_KEY || "").trim();
const cfgOutPath = path.join(OUT, "src", "services", "apkRuntimeConfig.js");
fs.writeFileSync(
  cfgOutPath,
  `export const APK_AI_CONFIG = {\n  nvidiaApiKey: ${JSON.stringify(injectedNvidiaKey)},\n  model: "qwen/qwen4-35b-a3b",\n  sinhalaModel: "qwen/qwen4-35b-a3b",\n  fallbackModel: "nvidia/nemotron-3.5-super-vl-120b-a12b",\n  tertiaryModel: "nvidia/nemotron-3-ultra-550b-a55b",\n};\n`,
  "utf8"
);

console.log(
  `Synced ${fileCount} production web files (${(totalBytes / 1024).toFixed(1)} KB) -> www/ (APK NVIDIA AI key: ${
    injectedNvidiaKey ? "injected" : "not set"
  })`
);
