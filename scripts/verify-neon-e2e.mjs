import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";
import { createRealtimeClient } from "@neon/realtime/client";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");

function loadEnv(path) {
  if (!existsSync(path)) return;
  const raw = readFileSync(path, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim().replace(/^"|"$/g, "");
    if (!(k in process.env)) process.env[k] = v;
  }
}

loadEnv(resolve(rootDir, ".env.local"));

const AUTH_URL = process.env.NEON_AUTH_BASE_URL;
const REALTIME_URL = process.env.NEON_REALTIME_URL;
const FN_URL = process.env.VITE_NEON_FUNCTION_URL || `https://${process.env.NEON_BRANCH_ID}-damini.compute.${process.env.NEON_FUNCTION_HOST_SUFFIX}`;
const FASTAPI_URL = process.env.VITE_FASTAPI_URL || "http://127.0.0.1:8000";
const VITE_URL = "http://localhost:5173";

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function main() {
  const results = [];
  const testEmail = `e2e_${Date.now()}@damini-test.local`;
  const testPassword = "DaminiTestPass!2026";
  let userId = "";

  // 1. Postgres direct verification
  console.log("[1/6] Testing Neon Postgres direct query...");
  const pgClient = new Client({ connectionString: process.env.DATABASE_URL });
  await pgClient.connect();
  const { rows: tables } = await pgClient.query(
    `SELECT c.relname AS name, c.relrowsecurity AS rls
     FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname LIKE 'damini_%' ORDER BY 1`
  );
  await pgClient.end();
  assert(tables.length === 10, `Expected 10 damini_* tables, got ${tables.length}`);
  assert(tables.every((t) => t.rls === false), "Expected RLS disabled on Realtime tables");
  results.push(`Postgres: OK (${tables.map((t) => t.name).join(", ")})`);

  // 2. Neon Function health + unauth rejection
  console.log("[2/6] Testing deployed Neon Function (/health & auth guard)...");
  const fnHealthRes = await fetch(`${FN_URL}/health`);
  const fnHealth = await fnHealthRes.json();
  assert(fnHealthRes.status === 200 && fnHealth.status === "ok", "Neon Function /health failed");
  assert(fnHealth.authConfigured && fnHealth.realtimeConfigured && fnHealth.aiGatewayConfigured, "Missing service config in Neon Function");
  const unauthRes = await fetch(`${FN_URL}/api/workspace`);
  assert(unauthRes.status === 401, `Expected 401 without JWT, got ${unauthRes.status}`);
  results.push(`Neon Function: OK (${FN_URL}/health -> pg ${fnHealth.pgVersion}, unauth=401)`);

  // 3. Neon Auth sign-up, wrong password rejection, sign-in, JWT token minting
  console.log("[3/6] Testing Neon Auth (sign-up, wrong password, sign-in, JWT)...");
  const signUpRes = await fetch(`${AUTH_URL}/sign-up/email`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: VITE_URL,
    },
    body: JSON.stringify({
      email: testEmail,
      password: testPassword,
      name: "Damini E2E Tester",
    }),
  });
  const signUpData = await signUpRes.json();
  assert(signUpRes.ok, `Sign-up failed (${signUpRes.status}): ${JSON.stringify(signUpData)}`);
  userId = signUpData.user?.id || "";

  const badLoginRes = await fetch(`${AUTH_URL}/sign-in/email`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: VITE_URL,
    },
    body: JSON.stringify({ email: testEmail, password: "WrongPassword999!" }),
  });
  assert(badLoginRes.status >= 400, `Expected invalid password rejection, got ${badLoginRes.status}`);

  const loginRes = await fetch(`${AUTH_URL}/sign-in/email`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: VITE_URL,
    },
    body: JSON.stringify({ email: testEmail, password: testPassword }),
  });
  assert(loginRes.ok, `Sign-in failed (${loginRes.status})`);

  const rawCookies = loginRes.headers.getSetCookie
    ? loginRes.headers.getSetCookie()
    : (loginRes.headers.get("set-cookie") ? [loginRes.headers.get("set-cookie")] : []);
  const cookieHeader = rawCookies.map((c) => c.split(";")[0]).join("; ");

  const tokenRes = await fetch(`${AUTH_URL}/token`, {
    headers: {
      Cookie: cookieHeader,
      Origin: VITE_URL,
    },
  });
  const tokenJson = await tokenRes.json();
  const jwt = tokenJson.token || tokenJson.data?.token;
  assert(typeof jwt === "string" && jwt.split(".").length === 3, "Failed to mint JWT from /token");

  const profilePut = await fetch(`${FN_URL}/api/profile`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${jwt}`,
    },
    body: JSON.stringify({
      name: "Damini E2E Tester",
      email: testEmail,
      city: "Dhaka",
      utility: "DESCO",
      meterNumber: "MTR-E2E-1001",
    }),
  });
  assert(profilePut.ok, `Profile upsert failed (${profilePut.status})`);
  results.push(`Neon Auth: OK (sign-up, wrong-password=${badLoginRes.status}, sign-in, JWT verified)`);

  // 4. Neon Realtime sealing + live WebSocket + txid wait
  console.log("[4/6] Testing Neon Realtime (seal query + WebSocket subscribe + awaitTxId)...");
  const sealRes = await fetch(`${FN_URL}/api/realtime/queries`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${jwt}`,
    },
    body: "{}",
  });
  assert(sealRes.ok, `Seal queries failed (${sealRes.status})`);
  const sealed = await sealRes.json();
  assert(typeof sealed.meters?.capability === "string", `Missing sealed meters capability: ${JSON.stringify(Object.keys(sealed.meters || {}))}`);

  const rtClient = createRealtimeClient({
    url: REALTIME_URL,
    logLevel: "info",
  });
  const meterSub = await rtClient.subscribe(sealed.meters);
  await new Promise((resolveReady, rejectReady) => {
    const timer = setTimeout(() => {
      rejectReady(new Error(`Realtime initial snapshot timeout (last status=${meterSub.getSnapshot().status}, error=${meterSub.getSnapshot().error?.message})`));
    }, 10000);
    const snap = meterSub.getSnapshot();
    if (snap.status === "live") {
      clearTimeout(timer);
      resolveReady();
      return;
    }
    const off = meterSub.onChange((next) => {
      if (next.status === "live") {
        clearTimeout(timer);
        off();
        resolveReady();
      } else if (next.error) {
        clearTimeout(timer);
        off();
        rejectReady(next.error);
      }
    });
  });

  const addMeterRes = await fetch(`${FN_URL}/api/meters`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${jwt}`,
    },
    body: JSON.stringify({
      label: "E2E Realtime Meter",
      meterType: "Prepaid Smart",
      utility: "DESCO",
      appliances: "Test Fridge",
    }),
  });
  const addMeterJson = await addMeterRes.json();
  assert(addMeterRes.status === 201 && addMeterJson.txid, "Failed creating test meter via Neon Function");
  await meterSub.awaitTxId(addMeterJson.txid, 10000);
  const afterAddRows = meterSub.getSnapshot().data;
  assert(afterAddRows.some((m) => m.id === addMeterJson.meter.id), "Realtime snapshot did not receive inserted meter after awaitTxId");

  await fetch(`${FN_URL}/api/meters/${addMeterJson.meter.id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${jwt}` },
  });
  meterSub.unsubscribe();
  rtClient.close();
  results.push(`Neon Realtime: OK (WebSocket ready, txid=${addMeterJson.txid} synced live row)`);

  // 5. FastAPI + Vite dev server checks
  console.log("[5/6] Testing running Vite frontend and FastAPI Postgres backend...");
  const viteRes = await fetch(VITE_URL);
  const viteHtml = await viteRes.text();
  assert(viteRes.status === 200 && viteHtml.includes("<title>"), "Vite frontend not serving HTML");

  const apiHealthRes = await fetch(`${FASTAPI_URL}/api/v1/health`);
  const apiHealth = await apiHealthRes.json();
  assert(apiHealthRes.status === 200 && apiHealth.postgres_connected === true, `FastAPI Postgres check failed: ${JSON.stringify(apiHealth)}`);

  const apiAnalyzeRes = await fetch(`${FASTAPI_URL}/api/v1/analyze`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      source: "auto_fetch",
      provider: "DESCO",
      meter_id: "MTR-E2E-1001",
      context_intervals: [],
    }),
  });
  const apiAnalyze = await apiAnalyzeRes.json();
  assert(apiAnalyzeRes.status === 200 && Array.isArray(apiAnalyze.top_factors), "FastAPI /api/v1/analyze failed");
  results.push(`FastAPI + Vite: OK (Vite=200, FastAPI Postgres=${apiHealth.postgres_database}, tables=${apiHealth.postgres_tables}, analyze=${apiAnalyze.classification})`);

  // 6. Neon AI Gateway live test
  console.log("[6/6] Testing Neon AI Gateway (/v1/models and /v1/chat/completions proxy)...");
  const aiModelsRes = await fetch(`${FN_URL}/api/ai/models`, {
    headers: { Authorization: `Bearer ${jwt}` },
  });
  const aiModels = await aiModelsRes.json();
  const aiExplainRes = await fetch(`${FN_URL}/api/ai/explain`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${jwt}`,
    },
    body: JSON.stringify({
      reportTitle: "E2E Check",
      classification: apiAnalyze.classification,
      summary: apiAnalyze.summary,
      factors: [],
      contextNotes: [],
    }),
  });
  const aiExplain = await aiExplainRes.json();
  results.push(
    `Neon AI Gateway: HTTP ${aiExplain.gatewayStatus} (modelsOk=${aiModels.ok}, modelsCount=${aiModels.models?.length ?? 0}, explainOk=${aiExplain.ok}, detail=${aiExplain.error || aiModels.error || "ok"})`
  );

  // Cleanup test data (including any stale e2e_*@damini-test.local runs)
  const cleanClient = new Client({ connectionString: process.env.DATABASE_URL_UNPOOLED });
  await cleanClient.connect();
  await cleanClient.query(
    `DELETE FROM damini_meters WHERE user_id = $1 OR user_id IN (SELECT id::text FROM neon_auth."user" WHERE email LIKE 'e2e_%@damini-test.local')`,
    [userId || ""]
  );
  await cleanClient.query(
    `DELETE FROM damini_context_intervals WHERE user_id = $1 OR user_id IN (SELECT id::text FROM neon_auth."user" WHERE email LIKE 'e2e_%@damini-test.local')`,
    [userId || ""]
  );
  await cleanClient.query(
    `DELETE FROM damini_reports WHERE user_id = $1 OR user_id IN (SELECT id::text FROM neon_auth."user" WHERE email LIKE 'e2e_%@damini-test.local')`,
    [userId || ""]
  );
  await cleanClient.query(
    `DELETE FROM damini_profiles WHERE user_id = $1 OR email LIKE 'e2e_%@damini-test.local'`,
    [userId || ""]
  );
  await cleanClient
    .query(`DELETE FROM neon_auth."user" WHERE id::text = $1 OR email LIKE 'e2e_%@damini-test.local'`, [userId || ""])
    .catch(() => {});
  await cleanClient.end();

  console.log("\n=== E2E VERIFICATION SUMMARY ===");
  for (const r of results) console.log(" - " + r);
}

main().catch((err) => {
  console.error("E2E verification error:", err);
  process.exit(1);
});
