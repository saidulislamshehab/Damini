import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");

function loadEnvFile(filePath) {
  if (!existsSync(filePath)) return;
  const raw = readFileSync(filePath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(resolve(rootDir, ".env.local"));
loadEnvFile(resolve(rootDir, ".env"));

const connectionString = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!connectionString) {
  console.error("Missing DATABASE_URL_UNPOOLED or DATABASE_URL in environment.");
  process.exit(1);
}

const schemaSql = `
CREATE TABLE IF NOT EXISTS damini_profiles (
  user_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Dhaka',
  utility TEXT NOT NULL DEFAULT 'DESCO',
  meter_number TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS damini_meters (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  label TEXT NOT NULL,
  meter_type TEXT NOT NULL,
  utility TEXT NOT NULL,
  appliances TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_damini_meters_user_id ON damini_meters (user_id);

CREATE TABLE IF NOT EXISTS damini_context_intervals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  interval_type TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_damini_context_intervals_user_id ON damini_context_intervals (user_id);

CREATE TABLE IF NOT EXISTS damini_reports (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL,
  created_at TEXT NOT NULL,
  source_name TEXT NOT NULL,
  scenario_json JSONB NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_damini_reports_user_id ON damini_reports (user_id);

-- Versioned additive migrations for expanded User Dashboard (v2)
ALTER TABLE damini_meters ADD COLUMN IF NOT EXISTS meter_number TEXT NOT NULL DEFAULT '';
ALTER TABLE damini_meters ADD COLUMN IF NOT EXISTS is_primary BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE damini_meters ADD COLUMN IF NOT EXISTS updated_at TEXT NOT NULL DEFAULT '';

ALTER TABLE damini_context_intervals ADD COLUMN IF NOT EXISTS meter_id TEXT;
ALTER TABLE damini_context_intervals ADD COLUMN IF NOT EXISTS updated_at TEXT NOT NULL DEFAULT '';

ALTER TABLE damini_reports ADD COLUMN IF NOT EXISTS meter_id TEXT;
ALTER TABLE damini_reports ADD COLUMN IF NOT EXISTS analysis_source TEXT NOT NULL DEFAULT 'csv';
ALTER TABLE damini_reports ADD COLUMN IF NOT EXISTS risk_category TEXT NOT NULL DEFAULT 'normal';
ALTER TABLE damini_reports ADD COLUMN IF NOT EXISTS model_version TEXT NOT NULL DEFAULT '';
ALTER TABLE damini_reports ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'completed';
ALTER TABLE damini_reports ADD COLUMN IF NOT EXISTS updated_at TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_damini_reports_user_created ON damini_reports (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_damini_reports_meter_id ON damini_reports (meter_id);
CREATE INDEX IF NOT EXISTS idx_damini_intervals_meter_id ON damini_context_intervals (meter_id);

CREATE TABLE IF NOT EXISTS damini_notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link TEXT NOT NULL DEFAULT '',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_damini_notifications_user_created ON damini_notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_damini_notifications_user_read ON damini_notifications (user_id, is_read);

CREATE TABLE IF NOT EXISTS damini_preferences (
  user_id TEXT PRIMARY KEY,
  date_format TEXT NOT NULL DEFAULT 'YYYY-MM-DD',
  default_date_range TEXT NOT NULL DEFAULT '30d',
  email_notifications BOOLEAN NOT NULL DEFAULT FALSE,
  review_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  report_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  meter_alerts BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TEXT NOT NULL
);

-- Versioned additive migrations for Real ML Inference & 10-Minute Simulation (v3)
ALTER TABLE damini_meters ADD COLUMN IF NOT EXISTS is_simulated BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE damini_meters ADD COLUMN IF NOT EXISTS simulation_scenario TEXT NOT NULL DEFAULT 'normal';
ALTER TABLE damini_meters ADD COLUMN IF NOT EXISTS simulation_bootstrapped BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS damini_meter_readings (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  meter_id TEXT NOT NULL,
  timestamp_utc TIMESTAMPTZ NOT NULL,
  interval_kwh DOUBLE PRECISION,
  power_on BOOLEAN NOT NULL DEFAULT TRUE,
  is_missing BOOLEAN NOT NULL DEFAULT FALSE,
  data_source TEXT NOT NULL DEFAULT 'SIMULATED',
  scenario TEXT NOT NULL DEFAULT 'normal',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (meter_id, timestamp_utc)
);

CREATE INDEX IF NOT EXISTS idx_damini_readings_meter_ts ON damini_meter_readings (meter_id, timestamp_utc DESC);
CREATE INDEX IF NOT EXISTS idx_damini_readings_user_ts ON damini_meter_readings (user_id, timestamp_utc DESC);

CREATE TABLE IF NOT EXISTS damini_monthly_aggregates (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  meter_id TEXT NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  total_kwh DOUBLE PRECISION NOT NULL,
  expected_readings INTEGER NOT NULL,
  received_readings INTEGER NOT NULL,
  completeness_percentage DOUBLE PRECISION NOT NULL,
  is_complete BOOLEAN NOT NULL DEFAULT FALSE,
  is_projected BOOLEAN NOT NULL DEFAULT FALSE,
  data_source TEXT NOT NULL DEFAULT 'SIMULATED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (meter_id, period_start)
);

CREATE INDEX IF NOT EXISTS idx_damini_monthly_meter_period ON damini_monthly_aggregates (meter_id, period_start DESC);
CREATE INDEX IF NOT EXISTS idx_damini_monthly_user_period ON damini_monthly_aggregates (user_id, period_start DESC);

CREATE TABLE IF NOT EXISTS damini_analyses (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  meter_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  model_version TEXT NOT NULL,
  artifact_version TEXT NOT NULL,
  feature_version TEXT NOT NULL,
  input_window_start DATE NOT NULL,
  input_window_end DATE NOT NULL,
  monthly_input JSONB NOT NULL,
  month_labels JSONB NOT NULL,
  risk_band TEXT,
  classification TEXT,
  summary TEXT NOT NULL DEFAULT '',
  reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  peer_reference JSONB NOT NULL DEFAULT '[]'::jsonb,
  data_completeness DOUBLE PRECISION NOT NULL DEFAULT 0.0,
  is_provisional BOOLEAN NOT NULL DEFAULT FALSE,
  inference_status TEXT NOT NULL,
  explanation_status TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'SIMULATED',
  processing_metadata JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_damini_analyses_meter_created ON damini_analyses (meter_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_damini_analyses_user_created ON damini_analyses (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS damini_worker_status (
  worker_name TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'idle',
  last_heartbeat_at TIMESTAMPTZ,
  last_tick_at TIMESTAMPTZ,
  next_tick_at TIMESTAMPTZ,
  last_inference_at TIMESTAMPTZ,
  last_error TEXT,
  ticks_completed INTEGER NOT NULL DEFAULT 0,
  readings_generated INTEGER NOT NULL DEFAULT 0,
  inferences_completed INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

async function main() {
  const client = new Client({ connectionString });
  await client.connect();
  try {
    await client.query(schemaSql);
    const { rows } = await client.query(`
      SELECT
        c.relname AS table_name,
        c.relrowsecurity AS rls_enabled,
        EXISTS (
          SELECT 1
          FROM pg_constraint con
          WHERE con.conrelid = c.oid AND con.contype = 'p'
        ) AS has_primary_key
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relkind = 'r'
        AND c.relname LIKE 'damini_%'
      ORDER BY c.relname;
    `);
    console.log("Migrated Damini tables on Neon Postgres:");
    console.table(rows);
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Migration failed:", err.message);
  process.exit(1);
});
