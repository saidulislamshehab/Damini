import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const envPath = resolve(__dirname, "..", ".env.local");

const raw = readFileSync(envPath, "utf8");
const lines = raw.split(/\r?\n/).filter((l) => l.trim() && !l.startsWith("VITE_"));
const envMap = {};

for (const line of lines) {
  const eq = line.indexOf("=");
  if (eq === -1) continue;
  const k = line.slice(0, eq).trim();
  let v = line.slice(eq + 1).trim();
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    v = v.slice(1, -1);
  }
  envMap[k] = v;
}

console.log("Env keys present in .env.local (boolean non-empty only):");
for (const k of Object.keys(envMap).sort()) {
  console.log(`  ${k}: nonEmpty=${Boolean(envMap[k])}, len=${envMap[k].length}`);
}

const viteLines = [
  `VITE_NEON_AUTH_URL=${envMap.NEON_AUTH_BASE_URL || ""}`,
  `VITE_NEON_REALTIME_URL=${envMap.NEON_REALTIME_URL || ""}`,
  `VITE_NEON_FUNCTION_URL=https://br-morning-bird-bi3mus38-damini.compute.c-5.ap-southeast-1.aws.neon.tech`,
  `VITE_FASTAPI_URL=http://127.0.0.1:8000`,
];

writeFileSync(envPath, `${lines.join("\n")}\n${viteLines.join("\n")}\n`, "utf8");
console.log("Updated .env.local with VITE_* keys cleanly.");
