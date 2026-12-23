import { Hono } from "hono";
import { cors } from "hono/cors";
import { Pool } from "pg";
import { attachDatabasePool } from "@neon/functions";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { createRealtime, rawSql } from "@neon/realtime/server";

const connectionString = process.env.DATABASE_URL;
const pool = connectionString
  ? new Pool({
      connectionString,
      max: 5,
    })
  : null;

if (pool) {
  attachDatabasePool(pool);
}

const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
const jwks = jwksUrl ? createRemoteJWKSet(new URL(jwksUrl)) : null;

const realtimeSecret =
  process.env.DAMINI_REALTIME_SECRET || process.env.NEON_REALTIME_SECRET;
const realtime = realtimeSecret
  ? createRealtime({
      secret: realtimeSecret,
      db: "neondb",
      debugMode: process.env.NODE_ENV !== "production",
    })
  : null;

const ALLOWED_ORIGINS = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
]);

const VALID_UTILITIES = new Set([
  "DESCO",
  "DPDC",
  "BPDB",
  "BREB",
  "BREB / Palli Bidyut",
  "NESCO",
  "WZPDCL",
  "Other",
]);

const VALID_INTERVAL_TYPES = new Set([
  "vacation",
  "temporary_absence",
  "load_shedding",
  "outage",
  "maintenance",
  "other",
]);

const VALID_DATE_FORMATS = new Set(["YYYY-MM-DD", "DD/MM/YYYY", "DD MMM YYYY"]);
const VALID_DATE_RANGES = new Set(["7d", "30d", "90d", "6m", "12m"]);
const VALID_REPORT_STATUSES = new Set(["completed", "reviewed", "needs_review", "archived"]);

interface AuthUser {
  userId: string;
  email: string;
  name: string;
}

interface ScenarioLike {
  statusTone?: string;
  statusLabel?: string;
  assessmentNote?: string;
  completenessPct?: string;
  monthlyTotalKwh?: string;
  dailyAverageKwh?: string;
  series?: Array<{
    date?: string;
    kwh?: number;
    baseline?: number;
    flagged?: boolean;
  }>;
}

function isValidDateString(val: string | undefined): val is string {
  if (!val) return false;
  return /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
}

function sanitizeId(raw: string | undefined): string {
  return (raw || "").trim().slice(0, 120);
}

function csvEscape(value: unknown): string {
  const s = String(value ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function parseKwhFromSeries(reports: Array<{ scenario_json: ScenarioLike; created_at: string }>) {
  const dailyMap = new Map<string, number>();
  for (const rep of reports) {
    const series = rep.scenario_json?.series;
    if (!Array.isArray(series)) continue;
    for (const pt of series) {
      if (typeof pt.date === "string" && typeof pt.kwh === "number" && Number.isFinite(pt.kwh)) {
        if (!dailyMap.has(pt.date)) {
          dailyMap.set(pt.date, pt.kwh);
        }
      }
    }
  }
  return Array.from(dailyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, kwh]) => ({ date, kwh }));
}

function getRangeStartDate(range: string | undefined, customStart: string | undefined): string | null {
  if (customStart && isValidDateString(customStart)) return customStart.trim();
  const daysByRange: Record<string, number> = {
    "7d": 7,
    "30d": 30,
    "90d": 90,
    "6m": 180,
    "12m": 365,
  };
  const days = range ? daysByRange[range] : undefined;
  if (!days) return null;
  const dt = new Date();
  dt.setDate(dt.getDate() - days);
  return dt.toISOString().slice(0, 10);
}

async function authenticateRequest(authHeader: string | undefined): Promise<AuthUser | null> {
  if (!authHeader || !authHeader.startsWith("Bearer ") || !jwks) {
    return null;
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    return null;
  }
  try {
    const { payload } = await jwtVerify(token, jwks);
    if (!payload.sub) {
      return null;
    }
    return {
      userId: String(payload.sub),
      email: typeof payload.email === "string" ? payload.email : "",
      name: typeof payload.name === "string" ? payload.name : "",
    };
  } catch {
    return null;
  }
}

async function withWriteTransaction<T>(
  fn: (client: import("pg").PoolClient) => Promise<T>
): Promise<{ result: T; txid: string }> {
  if (!pool) {
    throw new Error("DATABASE_URL is not configured.");
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    const { rows } = await client.query<{ txid: string }>(
      "SELECT pg_current_xact_id()::text AS txid"
    );
    await client.query("COMMIT");
    return { result, txid: rows[0]?.txid ?? "" };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

async function createNotification(
  client: import("pg").PoolClient,
  userId: string,
  type: "analysis_complete" | "review_required" | "report_saved" | "meter_registered" | "meter_updated",
  title: string,
  message: string,
  link = ""
) {
  const prefRes = await client.query<{
    review_alerts: boolean;
    report_alerts: boolean;
    meter_alerts: boolean;
  }>(
    "SELECT review_alerts, report_alerts, meter_alerts FROM damini_preferences WHERE user_id = $1",
    [userId]
  );
  const prefs = prefRes.rows[0];
  if (prefs) {
    if (type === "review_required" && prefs.review_alerts === false) return null;
    if ((type === "report_saved" || type === "analysis_complete") && prefs.report_alerts === false) return null;
    if ((type === "meter_registered" || type === "meter_updated") && prefs.meter_alerts === false) return null;
  }
  const id = `ntf_${crypto.randomUUID().slice(0, 10)}`;
  const createdAt = new Date().toISOString();
  const res = await client.query(
    `INSERT INTO damini_notifications (id, user_id, type, title, message, link, is_read, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, FALSE, $7)
     RETURNING id, user_id, type, title, message, link, is_read, created_at`,
    [id, userId, type, title, message, link, createdAt]
  );
  return res.rows[0];
}

const app = new Hono();

app.use(
  "*",
  cors({
    origin: (origin) => {
      if (!origin) return "*";
      if (
        ALLOWED_ORIGINS.has(origin) ||
        origin.endsWith(".neon.tech") ||
        origin.endsWith(".vercel.app")
      ) {
        return origin;
      }
      return "http://localhost:5173";
    },
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Authorization", "Content-Type"],
    credentials: true,
    maxAge: 86400,
  })
);

app.get("/", (c) => {
  return c.json({
    service: "damini-neon-function",
    status: "ok",
    endpoints: [
      "/health",
      "/api/workspace",
      "/api/dashboard/summary",
      "/api/dashboard/activity",
      "/api/profile",
      "/api/preferences",
      "/api/meters",
      "/api/intervals",
      "/api/reports",
      "/api/notifications",
      "/api/realtime/queries",
      "/api/ai/models",
      "/api/ai/explain",
    ],
  });
});

app.get("/health", async (c) => {
  if (!pool) {
    return c.json({ status: "error", error: "DATABASE_URL is not configured" }, 500);
  }
  try {
    const { rows } = await pool.query<{ ok: number; db: string; pg_version: string }>(
      "SELECT 1 AS ok, current_database() AS db, current_setting('server_version') AS pg_version"
    );
    return c.json({
      status: "ok",
      service: "damini-neon-function",
      database: rows[0]?.db ?? "unknown",
      pgVersion: rows[0]?.pg_version ?? "unknown",
      authConfigured: Boolean(jwks),
      realtimeConfigured: Boolean(realtime),
      aiGatewayConfigured: Boolean(
        process.env.NEON_AI_GATEWAY_BASE_URL && process.env.NEON_AI_GATEWAY_TOKEN
      ),
    });
  } catch (err) {
    return c.json(
      {
        status: "error",
        error: err instanceof Error ? err.message : "Database health query failed",
      },
      500
    );
  }
});

// ==================== WORKSPACE SNAPSHOT ====================

app.get("/api/workspace", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  if (!pool) return c.json({ error: "DATABASE_URL is not configured" }, 500);

  const [profileRes, metersRes, intervalsRes, reportsRes, notificationsRes, preferencesRes] =
    await Promise.all([
      pool.query(
        "SELECT user_id, name, email, city, utility, meter_number, updated_at FROM damini_profiles WHERE user_id = $1",
        [user.userId]
      ),
      pool.query(
        `SELECT id, user_id, label, meter_type, utility, appliances, meter_number, is_primary, created_at, updated_at
         FROM damini_meters WHERE user_id = $1 ORDER BY is_primary DESC, created_at ASC`,
        [user.userId]
      ),
      pool.query(
        `SELECT id, user_id, interval_type, start_date, end_date, note, meter_id, created_at, updated_at
         FROM damini_context_intervals WHERE user_id = $1 ORDER BY start_date DESC`,
        [user.userId]
      ),
      pool.query(
        `SELECT id, user_id, title, created_at, source_name, scenario_json, meter_id, analysis_source, risk_category, model_version, status, updated_at
         FROM damini_reports WHERE user_id = $1 ORDER BY created_at DESC`,
        [user.userId]
      ),
      pool.query(
        `SELECT id, user_id, type, title, message, link, is_read, created_at
         FROM damini_notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
        [user.userId]
      ),
      pool.query(
        `SELECT user_id, date_format, default_date_range, email_notifications, review_alerts, report_alerts, meter_alerts, updated_at
         FROM damini_preferences WHERE user_id = $1`,
        [user.userId]
      ),
    ]);

  const unreadCount = notificationsRes.rows.filter((n) => !n.is_read).length;

  return c.json({
    user,
    profile: profileRes.rows[0] ?? null,
    meters: metersRes.rows,
    intervals: intervalsRes.rows,
    reports: reportsRes.rows,
    notifications: notificationsRes.rows,
    unreadNotifications: unreadCount,
    preferences: preferencesRes.rows[0] ?? {
      user_id: user.userId,
      date_format: "YYYY-MM-DD",
      default_date_range: "30d",
      email_notifications: false,
      review_alerts: true,
      report_alerts: true,
      meter_alerts: true,
      updated_at: "",
    },
  });
});

// ==================== DASHBOARD SUMMARY & ACTIVITY ====================

app.get("/api/dashboard/summary", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  if (!pool) return c.json({ error: "DATABASE_URL is not configured" }, 500);

  const range = c.req.query("range") || "30d";
  const startParam = c.req.query("startDate");
  const endParam = c.req.query("endDate");
  const meterId = c.req.query("meterId");

  const startDate = getRangeStartDate(range, startParam);
  const endDate = endParam && isValidDateString(endParam) ? endParam : null;

  const [metersRes, reportsRes] = await Promise.all([
    pool.query("SELECT COUNT(*)::int AS cnt FROM damini_meters WHERE user_id = $1", [user.userId]),
    pool.query<{
      id: string;
      created_at: string;
      risk_category: string;
      status: string;
      scenario_json: ScenarioLike;
      meter_id: string | null;
    }>(
      meterId
        ? `SELECT id, created_at, risk_category, status, scenario_json, meter_id
           FROM damini_reports WHERE user_id = $1 AND meter_id = $2 ORDER BY created_at DESC`
        : `SELECT id, created_at, risk_category, status, scenario_json, meter_id
           FROM damini_reports WHERE user_id = $1 ORDER BY created_at DESC`,
      meterId ? [user.userId, meterId] : [user.userId]
    ),
  ]);

  const allDaily = parseKwhFromSeries(reportsRes.rows);
  const filteredDaily = allDaily.filter((pt) => {
    if (startDate && pt.date < startDate) return false;
    if (endDate && pt.date > endDate) return false;
    return true;
  });

  const values = filteredDaily.map((pt) => pt.kwh);
  const hasData = values.length > 0;
  const totalKwh = hasData ? values.reduce((a, b) => a + b, 0) : null;
  const avgDailyKwh = hasData && totalKwh !== null ? totalKwh / values.length : null;
  const maxKwh = hasData ? Math.max(...values) : null;
  const minKwh = hasData ? Math.min(...values) : null;

  const filteredReports = reportsRes.rows.filter((r) => {
    if (startDate && r.created_at.slice(0, 10) < startDate) return false;
    if (endDate && r.created_at.slice(0, 10) > endDate) return false;
    return true;
  });

  const reviewCount = filteredReports.filter(
    (r) =>
      r.risk_category === "caution" ||
      r.risk_category === "suspicious" ||
      r.status === "needs_review" ||
      r.scenario_json?.statusTone === "caution"
  ).length;

  return c.json({
    range,
    startDate,
    endDate,
    hasConsumptionData: hasData,
    dataPointCount: values.length,
    totalKwh: totalKwh !== null ? Number(totalKwh.toFixed(2)) : null,
    avgDailyKwh: avgDailyKwh !== null ? Number(avgDailyKwh.toFixed(2)) : null,
    maxKwh: maxKwh !== null ? Number(maxKwh.toFixed(2)) : null,
    minKwh: minKwh !== null ? Number(minKwh.toFixed(2)) : null,
    registeredMeters: metersRes.rows[0]?.cnt ?? 0,
    totalAnalyses: filteredReports.length,
    requiresReview: reviewCount,
    latestAnalysisDate: reportsRes.rows[0]?.created_at ?? null,
    dailySeries: filteredDaily,
  });
});

app.get("/api/dashboard/activity", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  if (!pool) return c.json({ error: "DATABASE_URL is not configured" }, 500);

  const [reportsRes, metersRes, intervalsRes, notificationsRes] = await Promise.all([
    pool.query<{ id: string; title: string; created_at: string; risk_category: string }>(
      "SELECT id, title, created_at, risk_category FROM damini_reports WHERE user_id = $1 ORDER BY created_at DESC LIMIT 8",
      [user.userId]
    ),
    pool.query<{ id: string; label: string; utility: string; created_at: string }>(
      "SELECT id, label, utility, created_at FROM damini_meters WHERE user_id = $1 ORDER BY created_at DESC LIMIT 5",
      [user.userId]
    ),
    pool.query<{ id: string; interval_type: string; start_date: string; end_date: string; created_at: string }>(
      "SELECT id, interval_type, start_date, end_date, created_at FROM damini_context_intervals WHERE user_id = $1 ORDER BY created_at DESC LIMIT 5",
      [user.userId]
    ),
    pool.query<{ id: string; title: string; message: string; type: string; created_at: string; link: string }>(
      "SELECT id, title, message, type, created_at, link FROM damini_notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 5",
      [user.userId]
    ),
  ]);

  const activities = [
    ...reportsRes.rows.map((r) => ({
      id: `act_rep_${r.id}`,
      category: "report",
      title: `Analysis saved: ${r.title}`,
      timestamp: r.created_at,
      link: `/dashboard/reports/${r.id}`,
      tone: r.risk_category === "caution" ? "caution" : "normal",
    })),
    ...metersRes.rows.map((m) => ({
      id: `act_mtr_${m.id}`,
      category: "meter",
      title: `Meter registered: ${m.label} (${m.utility})`,
      timestamp: m.created_at,
      link: `/dashboard/meters/${m.id}`,
      tone: "info",
    })),
    ...intervalsRes.rows.map((i) => ({
      id: `act_int_${i.id}`,
      category: "context",
      title: `Logged ${i.interval_type.replace("_", " ")} (${i.start_date} to ${i.end_date})`,
      timestamp: i.created_at,
      link: "/dashboard/calendar",
      tone: "info",
    })),
    ...notificationsRes.rows.map((n) => ({
      id: `act_ntf_${n.id}`,
      category: "notification",
      title: n.title,
      timestamp: n.created_at,
      link: n.link || "/dashboard/notifications",
      tone: n.type === "review_required" ? "caution" : "info",
    })),
  ]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 15);

  return c.json({ activities });
});

// ==================== PROFILE & PREFERENCES ====================

app.put("/api/profile", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const body = (await c.req.json()) as {
    name?: string;
    city?: string;
    utility?: string;
    meterNumber?: string;
  };

  const name = (body.name || user.name || "Household User").trim().slice(0, 120);
  // Protect authentication identity: always preserve JWT email
  const email = user.email || "";
  const city = (body.city || "Dhaka").trim().slice(0, 100);
  const utilityRaw = (body.utility || "DESCO").trim();
  const utility = VALID_UTILITIES.has(utilityRaw) ? utilityRaw : "Other";
  const meterNumber = (body.meterNumber || "").trim().slice(0, 80);
  const updatedAt = new Date().toISOString();

  const { result, txid } = await withWriteTransaction(async (client) => {
    const upsertProfile = await client.query(
      `INSERT INTO damini_profiles (user_id, name, email, city, utility, meter_number, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (user_id) DO UPDATE SET
         name = EXCLUDED.name,
         email = CASE WHEN EXCLUDED.email <> '' THEN EXCLUDED.email ELSE damini_profiles.email END,
         city = EXCLUDED.city,
         utility = EXCLUDED.utility,
         meter_number = EXCLUDED.meter_number,
         updated_at = EXCLUDED.updated_at
       RETURNING user_id, name, email, city, utility, meter_number, updated_at`,
      [user.userId, name, email, city, utility, meterNumber, updatedAt]
    );

    if (meterNumber) {
      const existingMeters = await client.query(
        "SELECT id FROM damini_meters WHERE user_id = $1 LIMIT 1",
        [user.userId]
      );
      if (existingMeters.rowCount === 0) {
        const meterId = `mtr_${crypto.randomUUID().slice(0, 8)}`;
        await client.query(
          `INSERT INTO damini_meters (id, user_id, label, meter_type, utility, appliances, meter_number, is_primary, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, $8, $8)`,
          [
            meterId,
            user.userId,
            `Primary Meter (${meterNumber})`,
            "Prepaid Smart",
            utility,
            "Refrigerator, ceiling fans, LED lights, split AC",
            meterNumber,
            updatedAt,
          ]
        );
      }
    }

    return upsertProfile.rows[0];
  });

  return c.json({ profile: result, txid });
});

app.get("/api/preferences", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  if (!pool) return c.json({ error: "DATABASE_URL is not configured" }, 500);

  const res = await pool.query(
    `SELECT user_id, date_format, default_date_range, email_notifications, review_alerts, report_alerts, meter_alerts, updated_at
     FROM damini_preferences WHERE user_id = $1`,
    [user.userId]
  );

  return c.json({
    preferences: res.rows[0] ?? {
      user_id: user.userId,
      date_format: "YYYY-MM-DD",
      default_date_range: "30d",
      email_notifications: false,
      review_alerts: true,
      report_alerts: true,
      meter_alerts: true,
      updated_at: "",
    },
  });
});

app.put("/api/preferences", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const body = (await c.req.json()) as {
    dateFormat?: string;
    defaultDateRange?: string;
    emailNotifications?: boolean;
    reviewAlerts?: boolean;
    reportAlerts?: boolean;
    meterAlerts?: boolean;
  };

  const dateFormat = body.dateFormat && VALID_DATE_FORMATS.has(body.dateFormat)
    ? body.dateFormat
    : "YYYY-MM-DD";
  const defaultDateRange = body.defaultDateRange && VALID_DATE_RANGES.has(body.defaultDateRange)
    ? body.defaultDateRange
    : "30d";
  const emailNotifications = Boolean(body.emailNotifications);
  const reviewAlerts = body.reviewAlerts !== false;
  const reportAlerts = body.reportAlerts !== false;
  const meterAlerts = body.meterAlerts !== false;
  const updatedAt = new Date().toISOString();

  const { result, txid } = await withWriteTransaction(async (client) => {
    const res = await client.query(
      `INSERT INTO damini_preferences (user_id, date_format, default_date_range, email_notifications, review_alerts, report_alerts, meter_alerts, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (user_id) DO UPDATE SET
         date_format = EXCLUDED.date_format,
         default_date_range = EXCLUDED.default_date_range,
         email_notifications = EXCLUDED.email_notifications,
         review_alerts = EXCLUDED.review_alerts,
         report_alerts = EXCLUDED.report_alerts,
         meter_alerts = EXCLUDED.meter_alerts,
         updated_at = EXCLUDED.updated_at
       RETURNING user_id, date_format, default_date_range, email_notifications, review_alerts, report_alerts, meter_alerts, updated_at`,
      [user.userId, dateFormat, defaultDateRange, emailNotifications, reviewAlerts, reportAlerts, meterAlerts, updatedAt]
    );
    return res.rows[0];
  });

  return c.json({ preferences: result, txid });
});

// ==================== METERS CRUD ====================

app.get("/api/meters", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  if (!pool) return c.json({ error: "DATABASE_URL is not configured" }, 500);

  const res = await pool.query(
    `SELECT id, user_id, label, meter_type, utility, appliances, meter_number, is_primary, created_at, updated_at
     FROM damini_meters WHERE user_id = $1 ORDER BY is_primary DESC, created_at ASC`,
    [user.userId]
  );
  return c.json({ meters: res.rows });
});

app.get("/api/meters/:id", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  if (!pool) return c.json({ error: "DATABASE_URL is not configured" }, 500);

  const id = sanitizeId(c.req.param("id"));
  const [meterRes, reportsRes, intervalsRes] = await Promise.all([
    pool.query(
      `SELECT id, user_id, label, meter_type, utility, appliances, meter_number, is_primary, created_at, updated_at
       FROM damini_meters WHERE id = $1 AND user_id = $2`,
      [id, user.userId]
    ),
    pool.query(
      `SELECT id, user_id, title, created_at, source_name, scenario_json, meter_id, analysis_source, risk_category, model_version, status
       FROM damini_reports WHERE user_id = $1 AND meter_id = $2 ORDER BY created_at DESC`,
      [user.userId, id]
    ),
    pool.query(
      `SELECT id, user_id, interval_type, start_date, end_date, note, meter_id, created_at, updated_at
       FROM damini_context_intervals WHERE user_id = $1 AND (meter_id = $2 OR meter_id IS NULL) ORDER BY start_date DESC`,
      [user.userId, id]
    ),
  ]);

  if (!meterRes.rows[0]) {
    return c.json({ error: "Meter not found." }, 404);
  }

  return c.json({
    meter: meterRes.rows[0],
    reports: reportsRes.rows,
    intervals: intervalsRes.rows,
  });
});

app.post("/api/meters", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const body = (await c.req.json()) as {
    id?: string;
    label?: string;
    meterType?: string;
    utility?: string;
    appliances?: string;
    meterNumber?: string;
    isPrimary?: boolean;
  };

  if (!body.label?.trim() || !body.utility?.trim()) {
    return c.json({ error: "label and utility are required." }, 400);
  }

  const utility = VALID_UTILITIES.has(body.utility.trim()) ? body.utility.trim() : "Other";
  const id = sanitizeId(body.id) || `mtr_${crypto.randomUUID().slice(0, 8)}`;
  const createdAt = new Date().toISOString();
  const meterNumber = (body.meterNumber || "").trim().slice(0, 80);

  const { result, txid } = await withWriteTransaction(async (client) => {
    const existingCount = await client.query<{ cnt: number }>(
      "SELECT COUNT(*)::int AS cnt FROM damini_meters WHERE user_id = $1",
      [user.userId]
    );
    const shouldBePrimary = Boolean(body.isPrimary) || (existingCount.rows[0]?.cnt ?? 0) === 0;
    if (shouldBePrimary) {
      await client.query("UPDATE damini_meters SET is_primary = FALSE WHERE user_id = $1", [user.userId]);
    }
    const res = await client.query(
      `INSERT INTO damini_meters (id, user_id, label, meter_type, utility, appliances, meter_number, is_primary, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)
       RETURNING id, user_id, label, meter_type, utility, appliances, meter_number, is_primary, created_at, updated_at`,
      [
        id,
        user.userId,
        body.label!.trim().slice(0, 120),
        (body.meterType || "Prepaid Smart").trim().slice(0, 60),
        utility,
        (body.appliances || "").trim().slice(0, 500),
        meterNumber,
        shouldBePrimary,
        createdAt,
      ]
    );
    await createNotification(
      client,
      user.userId,
      "meter_registered",
      `Meter registered: ${body.label!.trim().slice(0, 80)}`,
      `Added ${utility} meter to your household workspace.`,
      `/dashboard/meters/${id}`
    );
    return res.rows[0];
  });

  return c.json({ meter: result, txid }, 201);
});

app.put("/api/meters/:id", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const id = sanitizeId(c.req.param("id"));
  const body = (await c.req.json()) as {
    label?: string;
    meterType?: string;
    utility?: string;
    appliances?: string;
    meterNumber?: string;
    isPrimary?: boolean;
  };

  if (!body.label?.trim() || !body.utility?.trim()) {
    return c.json({ error: "label and utility are required." }, 400);
  }

  const utility = VALID_UTILITIES.has(body.utility.trim()) ? body.utility.trim() : "Other";
  const updatedAt = new Date().toISOString();

  const { result, txid } = await withWriteTransaction(async (client) => {
    if (body.isPrimary) {
      await client.query("UPDATE damini_meters SET is_primary = FALSE WHERE user_id = $1", [user.userId]);
    }
    const res = await client.query(
      `UPDATE damini_meters
       SET label = $1,
           meter_type = $2,
           utility = $3,
           appliances = $4,
           meter_number = $5,
           is_primary = COALESCE($6, is_primary),
           updated_at = $7
       WHERE id = $8 AND user_id = $9
       RETURNING id, user_id, label, meter_type, utility, appliances, meter_number, is_primary, created_at, updated_at`,
      [
        body.label!.trim().slice(0, 120),
        (body.meterType || "Prepaid Smart").trim().slice(0, 60),
        utility,
        (body.appliances || "").trim().slice(0, 500),
        (body.meterNumber || "").trim().slice(0, 80),
        typeof body.isPrimary === "boolean" ? body.isPrimary : null,
        updatedAt,
        id,
        user.userId,
      ]
    );
    if (res.rows[0]) {
      await createNotification(
        client,
        user.userId,
        "meter_updated",
        `Meter updated: ${body.label!.trim().slice(0, 80)}`,
        `Updated household meter details (${utility}).`,
        `/dashboard/meters/${id}`
      );
    }
    return res.rows[0] ?? null;
  });

  if (!result) {
    return c.json({ error: "Meter not found." }, 404);
  }
  return c.json({ meter: result, txid });
});

app.post("/api/meters/:id/primary", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const id = sanitizeId(c.req.param("id"));
  const updatedAt = new Date().toISOString();

  const { result, txid } = await withWriteTransaction(async (client) => {
    const check = await client.query("SELECT id FROM damini_meters WHERE id = $1 AND user_id = $2", [id, user.userId]);
    if (!check.rows[0]) return null;
    await client.query("UPDATE damini_meters SET is_primary = FALSE WHERE user_id = $1", [user.userId]);
    const res = await client.query(
      `UPDATE damini_meters SET is_primary = TRUE, updated_at = $1 WHERE id = $2 AND user_id = $3
       RETURNING id, user_id, label, meter_type, utility, appliances, meter_number, is_primary, created_at, updated_at`,
      [updatedAt, id, user.userId]
    );
    return res.rows[0] ?? null;
  });

  if (!result) {
    return c.json({ error: "Meter not found." }, 404);
  }
  return c.json({ meter: result, txid });
});

app.delete("/api/meters/:id", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const id = sanitizeId(c.req.param("id"));
  const { result, txid } = await withWriteTransaction(async (client) => {
    // Preserve historical reports and intervals by clearing the meter reference
    await client.query("UPDATE damini_reports SET meter_id = NULL WHERE meter_id = $1 AND user_id = $2", [id, user.userId]);
    await client.query("UPDATE damini_context_intervals SET meter_id = NULL WHERE meter_id = $1 AND user_id = $2", [id, user.userId]);
    const res = await client.query(
      "DELETE FROM damini_meters WHERE id = $1 AND user_id = $2 RETURNING id",
      [id, user.userId]
    );
    return res.rowCount ?? 0;
  });

  if (result === 0) {
    return c.json({ error: "Meter not found." }, 404);
  }
  return c.json({ ok: true, id, txid });
});

// ==================== CONTEXT INTERVALS CRUD ====================

app.get("/api/intervals", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  if (!pool) return c.json({ error: "DATABASE_URL is not configured" }, 500);

  const res = await pool.query(
    `SELECT id, user_id, interval_type, start_date, end_date, note, meter_id, created_at, updated_at
     FROM damini_context_intervals WHERE user_id = $1 ORDER BY start_date DESC`,
    [user.userId]
  );
  return c.json({ intervals: res.rows });
});

app.post("/api/intervals", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const body = (await c.req.json()) as {
    id?: string;
    type?: string;
    startDate?: string;
    endDate?: string;
    note?: string;
    meterId?: string | null;
  };

  if (!body.type || !isValidDateString(body.startDate) || !isValidDateString(body.endDate)) {
    return c.json({ error: "type, startDate (YYYY-MM-DD), and endDate (YYYY-MM-DD) are required." }, 400);
  }
  if (body.endDate < body.startDate) {
    return c.json({ error: "endDate must be on or after startDate." }, 400);
  }

  const intervalType = VALID_INTERVAL_TYPES.has(body.type) ? body.type : "other";
  const id = sanitizeId(body.id) || `int_${crypto.randomUUID().slice(0, 8)}`;
  const createdAt = new Date().toISOString();
  const meterId = body.meterId ? sanitizeId(body.meterId) : null;

  const { result, txid } = await withWriteTransaction(async (client) => {
    const res = await client.query(
      `INSERT INTO damini_context_intervals (id, user_id, interval_type, start_date, end_date, note, meter_id, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)
       RETURNING id, user_id, interval_type, start_date, end_date, note, meter_id, created_at, updated_at`,
      [
        id,
        user.userId,
        intervalType,
        body.startDate!.trim(),
        body.endDate!.trim(),
        (body.note || "").trim().slice(0, 400),
        meterId,
        createdAt,
      ]
    );
    return res.rows[0];
  });

  return c.json({ interval: result, txid }, 201);
});

app.put("/api/intervals/:id", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const id = sanitizeId(c.req.param("id"));
  const body = (await c.req.json()) as {
    type?: string;
    startDate?: string;
    endDate?: string;
    note?: string;
    meterId?: string | null;
  };

  if (!body.type || !isValidDateString(body.startDate) || !isValidDateString(body.endDate)) {
    return c.json({ error: "type, startDate (YYYY-MM-DD), and endDate (YYYY-MM-DD) are required." }, 400);
  }
  if (body.endDate < body.startDate) {
    return c.json({ error: "endDate must be on or after startDate." }, 400);
  }

  const intervalType = VALID_INTERVAL_TYPES.has(body.type) ? body.type : "other";
  const meterId = body.meterId ? sanitizeId(body.meterId) : null;
  const updatedAt = new Date().toISOString();

  const { result, txid } = await withWriteTransaction(async (client) => {
    const res = await client.query(
      `UPDATE damini_context_intervals
       SET interval_type = $1, start_date = $2, end_date = $3, note = $4, meter_id = $5, updated_at = $6
       WHERE id = $7 AND user_id = $8
       RETURNING id, user_id, interval_type, start_date, end_date, note, meter_id, created_at, updated_at`,
      [
        intervalType,
        body.startDate!.trim(),
        body.endDate!.trim(),
        (body.note || "").trim().slice(0, 400),
        meterId,
        updatedAt,
        id,
        user.userId,
      ]
    );
    return res.rows[0] ?? null;
  });

  if (!result) {
    return c.json({ error: "Interval not found." }, 404);
  }
  return c.json({ interval: result, txid });
});

app.delete("/api/intervals/:id", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const id = sanitizeId(c.req.param("id"));
  const { result, txid } = await withWriteTransaction(async (client) => {
    const res = await client.query(
      "DELETE FROM damini_context_intervals WHERE id = $1 AND user_id = $2 RETURNING id",
      [id, user.userId]
    );
    return res.rowCount ?? 0;
  });

  if (result === 0) {
    return c.json({ error: "Interval not found." }, 404);
  }
  return c.json({ ok: true, id, txid });
});

// ==================== REPORTS & ANALYSIS HISTORY ====================

app.get("/api/reports", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  if (!pool) return c.json({ error: "DATABASE_URL is not configured" }, 500);

  const q = (c.req.query("q") || "").trim().toLowerCase();
  const meterId = c.req.query("meterId") || "";
  const risk = c.req.query("risk") || "";
  const source = c.req.query("source") || "";
  const status = c.req.query("status") || "";
  const startDate = c.req.query("startDate") || "";
  const endDate = c.req.query("endDate") || "";
  const page = Math.max(1, Number.parseInt(c.req.query("page") || "1", 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(c.req.query("limit") || "20", 10) || 20));

  const conditions: string[] = ["user_id = $1"];
  const params: unknown[] = [user.userId];
  let idx = 2;

  if (q) {
    conditions.push(`(LOWER(title) LIKE $${idx} OR LOWER(source_name) LIKE $${idx})`);
    params.push(`%${q}%`);
    idx += 1;
  }
  if (meterId) {
    conditions.push(`meter_id = $${idx}`);
    params.push(meterId);
    idx += 1;
  }
  if (risk) {
    conditions.push(`risk_category = $${idx}`);
    params.push(risk);
    idx += 1;
  }
  if (source) {
    conditions.push(`analysis_source = $${idx}`);
    params.push(source);
    idx += 1;
  }
  if (status) {
    conditions.push(`status = $${idx}`);
    params.push(status);
    idx += 1;
  }
  if (isValidDateString(startDate)) {
    conditions.push(`created_at >= $${idx}`);
    params.push(startDate);
    idx += 1;
  }
  if (isValidDateString(endDate)) {
    conditions.push(`created_at <= $${idx}`);
    params.push(`${endDate}Z`);
    idx += 1;
  }

  const whereSql = conditions.join(" AND ");
  const offset = (page - 1) * limit;

  const [countRes, rowsRes] = await Promise.all([
    pool.query<{ total: number }>(`SELECT COUNT(*)::int AS total FROM damini_reports WHERE ${whereSql}`, params),
    pool.query(
      `SELECT id, user_id, title, created_at, source_name, scenario_json, meter_id, analysis_source, risk_category, model_version, status, updated_at
       FROM damini_reports WHERE ${whereSql} ORDER BY created_at DESC LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, limit, offset]
    ),
  ]);

  const total = countRes.rows[0]?.total ?? 0;
  return c.json({
    reports: rowsRes.rows,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});

app.get("/api/reports/:id", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  if (!pool) return c.json({ error: "DATABASE_URL is not configured" }, 500);

  const id = sanitizeId(c.req.param("id"));
  const res = await pool.query(
    `SELECT id, user_id, title, created_at, source_name, scenario_json, meter_id, analysis_source, risk_category, model_version, status, updated_at
     FROM damini_reports WHERE id = $1 AND user_id = $2`,
    [id, user.userId]
  );

  if (!res.rows[0]) {
    return c.json({ error: "Report not found." }, 404);
  }
  return c.json({ report: res.rows[0] });
});

app.post("/api/reports", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const body = (await c.req.json()) as {
    id?: string;
    title?: string;
    createdAt?: string;
    sourceName?: string;
    scenario?: ScenarioLike;
    meterId?: string | null;
    analysisSource?: string;
    riskCategory?: string;
    modelVersion?: string;
    status?: string;
  };

  if (!body.title?.trim() || !body.sourceName?.trim() || !body.scenario) {
    return c.json({ error: "title, sourceName, and scenario are required." }, 400);
  }

  const id = sanitizeId(body.id) || `rep_${crypto.randomUUID().slice(0, 8)}`;
  const createdAt = (body.createdAt || new Date().toISOString().slice(0, 10)).trim();
  const updatedAt = new Date().toISOString();
  const meterId = body.meterId ? sanitizeId(body.meterId) : null;
  const riskCategory =
    body.riskCategory || (body.scenario?.statusTone === "caution" ? "caution" : "normal");
  const analysisSource = (body.analysisSource || "csv").trim().slice(0, 40);
  const modelVersion = (body.modelVersion || "").trim().slice(0, 60);
  const status =
    body.status && VALID_REPORT_STATUSES.has(body.status)
      ? body.status
      : riskCategory === "caution"
        ? "needs_review"
        : "completed";

  const { result, txid } = await withWriteTransaction(async (client) => {
    const res = await client.query(
      `INSERT INTO damini_reports (id, user_id, title, created_at, source_name, scenario_json, meter_id, analysis_source, risk_category, model_version, status, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $10, $11, $12)
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title,
         created_at = EXCLUDED.created_at,
         source_name = EXCLUDED.source_name,
         scenario_json = EXCLUDED.scenario_json,
         meter_id = EXCLUDED.meter_id,
         analysis_source = EXCLUDED.analysis_source,
         risk_category = EXCLUDED.risk_category,
         model_version = EXCLUDED.model_version,
         status = EXCLUDED.status,
         updated_at = EXCLUDED.updated_at
       WHERE damini_reports.user_id = EXCLUDED.user_id
       RETURNING id, user_id, title, created_at, source_name, scenario_json, meter_id, analysis_source, risk_category, model_version, status, updated_at`,
      [
        id,
        user.userId,
        body.title!.trim().slice(0, 160),
        createdAt,
        body.sourceName!.trim().slice(0, 160),
        JSON.stringify(body.scenario),
        meterId,
        analysisSource,
        riskCategory,
        modelVersion,
        status,
        updatedAt,
      ]
    );
    const savedRow = res.rows[0] ?? null;
    if (savedRow) {
      await createNotification(
        client,
        user.userId,
        riskCategory === "caution" ? "review_required" : "report_saved",
        riskCategory === "caution"
          ? `Review suggested: ${body.title!.trim().slice(0, 80)}`
          : `Report saved: ${body.title!.trim().slice(0, 80)}`,
        riskCategory === "caution"
          ? "A saved consumption analysis flagged a pattern worth checking against your vacation or outage calendar."
          : "Your electricity consumption analysis report has been saved.",
        `/dashboard/reports/${id}`
      );
    }
    return savedRow;
  });

  if (!result) {
    return c.json({ error: "Report ID already belongs to another account." }, 409);
  }

  return c.json({ report: result, txid }, 201);
});

app.put("/api/reports/:id", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const id = sanitizeId(c.req.param("id"));
  const body = (await c.req.json()) as {
    title?: string;
    status?: string;
    meterId?: string | null;
  };

  if (!body.title?.trim()) {
    return c.json({ error: "title is required." }, 400);
  }

  const status =
    body.status && VALID_REPORT_STATUSES.has(body.status) ? body.status : null;
  const updatedAt = new Date().toISOString();

  const { result, txid } = await withWriteTransaction(async (client) => {
    const res = await client.query(
      `UPDATE damini_reports
       SET title = $1,
           status = COALESCE($2, status),
           meter_id = COALESCE($3, meter_id),
           updated_at = $4
       WHERE id = $5 AND user_id = $6
       RETURNING id, user_id, title, created_at, source_name, scenario_json, meter_id, analysis_source, risk_category, model_version, status, updated_at`,
      [
        body.title!.trim().slice(0, 160),
        status,
        body.meterId ? sanitizeId(body.meterId) : null,
        updatedAt,
        id,
        user.userId,
      ]
    );
    return res.rows[0] ?? null;
  });

  if (!result) {
    return c.json({ error: "Report not found." }, 404);
  }
  return c.json({ report: result, txid });
});

app.get("/api/reports/:id/export", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  if (!pool) return c.json({ error: "DATABASE_URL is not configured" }, 500);

  const id = sanitizeId(c.req.param("id"));
  const res = await pool.query<{
    id: string;
    title: string;
    created_at: string;
    source_name: string;
    scenario_json: ScenarioLike;
  }>(
    `SELECT id, title, created_at, source_name, scenario_json
     FROM damini_reports WHERE id = $1 AND user_id = $2`,
    [id, user.userId]
  );

  const row = res.rows[0];
  if (!row) {
    return c.json({ error: "Report not found." }, 404);
  }

  const series = Array.isArray(row.scenario_json?.series) ? row.scenario_json.series : [];
  const header = "date,kwh,baseline,flagged";
  const lines = series.map((pt) =>
    [csvEscape(pt.date), csvEscape(pt.kwh), csvEscape(pt.baseline ?? ""), csvEscape(Boolean(pt.flagged))].join(",")
  );
  const csv = [
    `# Report: ${row.title}`,
    `# Created: ${row.created_at}`,
    `# Source: ${row.source_name}`,
    `# Assessment: ${row.scenario_json?.statusLabel ?? ""}`,
    header,
    ...lines,
  ].join("\n");

  return new Response(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="damini_report_${id}.csv"`,
    },
  });
});

app.delete("/api/reports/:id", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const id = sanitizeId(c.req.param("id"));
  const { result, txid } = await withWriteTransaction(async (client) => {
    const res = await client.query(
      "DELETE FROM damini_reports WHERE id = $1 AND user_id = $2 RETURNING id",
      [id, user.userId]
    );
    return res.rowCount ?? 0;
  });

  if (result === 0) {
    return c.json({ error: "Report not found." }, 404);
  }
  return c.json({ ok: true, id, txid });
});

// ==================== NOTIFICATIONS ====================

app.get("/api/notifications", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  if (!pool) return c.json({ error: "DATABASE_URL is not configured" }, 500);

  const res = await pool.query(
    `SELECT id, user_id, type, title, message, link, is_read, created_at
     FROM damini_notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100`,
    [user.userId]
  );
  const unreadCount = res.rows.filter((n) => !n.is_read).length;
  return c.json({ notifications: res.rows, unreadCount });
});

app.get("/api/notifications/unread-count", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  if (!pool) return c.json({ error: "DATABASE_URL is not configured" }, 500);

  const res = await pool.query<{ unread: number }>(
    "SELECT COUNT(*)::int AS unread FROM damini_notifications WHERE user_id = $1 AND is_read = FALSE",
    [user.userId]
  );
  return c.json({ unreadCount: res.rows[0]?.unread ?? 0 });
});

app.patch("/api/notifications/:id/read", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const id = sanitizeId(c.req.param("id"));
  const { result, txid } = await withWriteTransaction(async (client) => {
    const res = await client.query(
      `UPDATE damini_notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2
       RETURNING id, user_id, type, title, message, link, is_read, created_at`,
      [id, user.userId]
    );
    return res.rows[0] ?? null;
  });

  if (!result) {
    return c.json({ error: "Notification not found." }, 404);
  }
  return c.json({ notification: result, txid });
});

app.post("/api/notifications/read-all", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const { result, txid } = await withWriteTransaction(async (client) => {
    const res = await client.query(
      "UPDATE damini_notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE",
      [user.userId]
    );
    return res.rowCount ?? 0;
  });

  return c.json({ ok: true, updated: result, txid });
});

app.delete("/api/notifications/:id", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const id = sanitizeId(c.req.param("id"));
  const { result, txid } = await withWriteTransaction(async (client) => {
    const res = await client.query(
      "DELETE FROM damini_notifications WHERE id = $1 AND user_id = $2 RETURNING id",
      [id, user.userId]
    );
    return res.rowCount ?? 0;
  });

  if (result === 0) {
    return c.json({ error: "Notification not found." }, 404);
  }
  return c.json({ ok: true, id, txid });
});

// ==================== REALTIME & AI GATEWAY ====================

app.post("/api/realtime/queries", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  if (!realtime) {
    return c.json({ error: "NEON_REALTIME_SECRET is not configured." }, 500);
  }

  const [meters, intervals, reports] = await Promise.all([
    realtime.seal({
      query: rawSql(
        `SELECT id, user_id, label, meter_type, utility, appliances, meter_number, is_primary, created_at, updated_at
         FROM damini_meters WHERE user_id = $1 ORDER BY is_primary DESC, created_at ASC`,
        [user.userId]
      ),
    }),
    realtime.seal({
      query: rawSql(
        `SELECT id, user_id, interval_type, start_date, end_date, note, meter_id, created_at, updated_at
         FROM damini_context_intervals WHERE user_id = $1 ORDER BY start_date DESC`,
        [user.userId]
      ),
    }),
    realtime.seal({
      query: rawSql(
        `SELECT id, user_id, title, created_at, source_name, scenario_json, meter_id, analysis_source, risk_category, model_version, status, updated_at
         FROM damini_reports WHERE user_id = $1 ORDER BY created_at DESC`,
        [user.userId]
      ),
    }),
  ]);

  return c.json({
    meters,
    intervals,
    reports,
  });
});

app.get("/api/ai/models", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const baseUrl = process.env.NEON_AI_GATEWAY_BASE_URL;
  const token = process.env.NEON_AI_GATEWAY_TOKEN;
  if (!baseUrl || !token) {
    return c.json(
      {
        ok: false,
        gatewayStatus: 500,
        error: "NEON_AI_GATEWAY_BASE_URL or NEON_AI_GATEWAY_TOKEN is not configured.",
        models: [],
      },
      200
    );
  }

  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/v1/models`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const payload = (await response.json().catch(() => ({}))) as {
    data?: unknown[];
    error?: unknown;
    message?: string;
  };

  if (!response.ok) {
    return c.json({
      ok: false,
      gatewayStatus: response.status,
      error: payload.message || JSON.stringify(payload.error ?? payload),
      models: [],
    });
  }

  return c.json({
    ok: true,
    gatewayStatus: response.status,
    models: Array.isArray(payload.data) ? payload.data : [],
  });
});

app.post("/api/ai/explain", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const baseUrl = process.env.NEON_AI_GATEWAY_BASE_URL;
  const token = process.env.NEON_AI_GATEWAY_TOKEN;
  if (!baseUrl || !token) {
    return c.json({
      ok: false,
      source: "unavailable",
      gatewayStatus: 500,
      error: "NEON_AI_GATEWAY_BASE_URL or NEON_AI_GATEWAY_TOKEN is not configured.",
    });
  }

  const body = (await c.req.json()) as {
    model?: string;
    reportTitle?: string;
    classification?: string;
    summary?: string;
    factors?: Array<{ label: string; impact: string; detail: string }>;
    contextNotes?: string[];
  };

  const model = (body.model || "google/gemini-2.5-flash").trim();
  const prompt = [
    "You are explaining a household electricity consumption screening report for Damini in Bangladesh.",
    "STRICT RULES:",
    "- Never accuse anyone of electricity theft or state theft is proven or confirmed.",
    "- Frame findings strictly as statistical pattern assessments that merit safe, calm verification.",
    "- Reference legitimate household causes (vacations, outages, seasonal AC/heater load, guests, meter faults).",
    `Report: ${body.reportTitle || "Household Check"}`,
    `Assessment: ${body.classification || "Pattern Assessment"}`,
    `Summary: ${body.summary || "No summary provided"}`,
    `Top SHAP Factors: ${JSON.stringify(body.factors || [])}`,
    `User Vacation/Outage Context: ${JSON.stringify(body.contextNotes || [])}`,
    "Respond in 3 concise, plain-language sentences plus 2 safe homeowner verification bullets.",
  ].join("\n");

  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/v1/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: "system",
          content:
            "You translate XGBoost + SHAP household electricity screening output into responsible, non-accusatory plain English for residential consumers in Bangladesh.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
      max_tokens: 280,
      temperature: 0.2,
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string } | string;
    message?: string;
  };

  if (!response.ok) {
    const errMsg =
      typeof payload.error === "string"
        ? payload.error
        : payload.error?.message || payload.message || `HTTP ${response.status}`;
    return c.json({
      ok: false,
      source: "unavailable",
      gatewayStatus: response.status,
      error: errMsg,
    });
  }

  return c.json({
    ok: true,
    source: "neon-ai-gateway",
    gatewayStatus: response.status,
    model,
    explanation: payload.choices?.[0]?.message?.content?.trim() || "",
  });
});

export default async function handler(request: Request): Promise<Response> {
  return app.fetch(request);
}
