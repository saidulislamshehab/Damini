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

interface AuthUser {
  userId: string;
  email: string;
  name: string;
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
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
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
      "/api/profile",
      "/api/meters",
      "/api/intervals",
      "/api/reports",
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

app.get("/api/workspace", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  if (!pool) return c.json({ error: "DATABASE_URL is not configured" }, 500);

  const [profileRes, metersRes, intervalsRes, reportsRes] = await Promise.all([
    pool.query(
      "SELECT user_id, name, email, city, utility, meter_number, updated_at FROM damini_profiles WHERE user_id = $1",
      [user.userId]
    ),
    pool.query(
      "SELECT id, user_id, label, meter_type, utility, appliances, created_at FROM damini_meters WHERE user_id = $1 ORDER BY created_at ASC",
      [user.userId]
    ),
    pool.query(
      "SELECT id, user_id, interval_type, start_date, end_date, note, created_at FROM damini_context_intervals WHERE user_id = $1 ORDER BY start_date DESC",
      [user.userId]
    ),
    pool.query(
      "SELECT id, user_id, title, created_at, source_name, scenario_json FROM damini_reports WHERE user_id = $1 ORDER BY created_at DESC",
      [user.userId]
    ),
  ]);

  return c.json({
    user,
    profile: profileRes.rows[0] ?? null,
    meters: metersRes.rows,
    intervals: intervalsRes.rows,
    reports: reportsRes.rows,
  });
});

app.put("/api/profile", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const body = (await c.req.json()) as {
    name?: string;
    email?: string;
    city?: string;
    utility?: string;
    meterNumber?: string;
  };

  const name = (body.name || user.name || "Household User").trim();
  const email = (body.email || user.email).trim();
  const city = (body.city || "Dhaka").trim();
  const utility = (body.utility || "DESCO").trim();
  const meterNumber = (body.meterNumber || "").trim();
  const updatedAt = new Date().toISOString();

  const { result, txid } = await withWriteTransaction(async (client) => {
    const upsertProfile = await client.query(
      `INSERT INTO damini_profiles (user_id, name, email, city, utility, meter_number, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (user_id) DO UPDATE SET
         name = EXCLUDED.name,
         email = EXCLUDED.email,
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
          `INSERT INTO damini_meters (id, user_id, label, meter_type, utility, appliances, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [
            meterId,
            user.userId,
            `Primary Meter (${meterNumber})`,
            "Prepaid Smart",
            utility,
            "Refrigerator, ceiling fans, LED lights, split AC",
            updatedAt,
          ]
        );
      }
    }

    return upsertProfile.rows[0];
  });

  return c.json({ profile: result, txid });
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
  };

  if (!body.label?.trim() || !body.utility?.trim()) {
    return c.json({ error: "label and utility are required." }, 400);
  }

  const id = (body.id || `mtr_${crypto.randomUUID().slice(0, 8)}`).trim();
  const createdAt = new Date().toISOString();

  const { result, txid } = await withWriteTransaction(async (client) => {
    const res = await client.query(
      `INSERT INTO damini_meters (id, user_id, label, meter_type, utility, appliances, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, user_id, label, meter_type, utility, appliances, created_at`,
      [
        id,
        user.userId,
        body.label!.trim(),
        (body.meterType || "Prepaid Smart").trim(),
        body.utility!.trim(),
        (body.appliances || "").trim(),
        createdAt,
      ]
    );
    return res.rows[0];
  });

  return c.json({ meter: result, txid }, 201);
});

app.delete("/api/meters/:id", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const id = c.req.param("id");
  const { result, txid } = await withWriteTransaction(async (client) => {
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

app.post("/api/intervals", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const body = (await c.req.json()) as {
    id?: string;
    type?: string;
    startDate?: string;
    endDate?: string;
    note?: string;
  };

  if (!body.type || !body.startDate || !body.endDate) {
    return c.json({ error: "type, startDate, and endDate are required." }, 400);
  }

  const id = (body.id || `int_${crypto.randomUUID().slice(0, 8)}`).trim();
  const createdAt = new Date().toISOString();

  const { result, txid } = await withWriteTransaction(async (client) => {
    const res = await client.query(
      `INSERT INTO damini_context_intervals (id, user_id, interval_type, start_date, end_date, note, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, user_id, interval_type, start_date, end_date, note, created_at`,
      [
        id,
        user.userId,
        body.type === "outage" ? "outage" : "vacation",
        body.startDate!.trim(),
        body.endDate!.trim(),
        (body.note || "").trim(),
        createdAt,
      ]
    );
    return res.rows[0];
  });

  return c.json({ interval: result, txid }, 201);
});

app.delete("/api/intervals/:id", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const id = c.req.param("id");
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

app.post("/api/reports", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const body = (await c.req.json()) as {
    id?: string;
    title?: string;
    createdAt?: string;
    sourceName?: string;
    scenario?: unknown;
  };

  if (!body.title?.trim() || !body.sourceName?.trim() || !body.scenario) {
    return c.json({ error: "title, sourceName, and scenario are required." }, 400);
  }

  const id = (body.id || `rep_${crypto.randomUUID().slice(0, 8)}`).trim();
  const createdAt = (body.createdAt || new Date().toISOString().slice(0, 10)).trim();

  const { result, txid } = await withWriteTransaction(async (client) => {
    const res = await client.query(
      `INSERT INTO damini_reports (id, user_id, title, created_at, source_name, scenario_json)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)
       ON CONFLICT (id) DO UPDATE SET
         title = EXCLUDED.title,
         created_at = EXCLUDED.created_at,
         source_name = EXCLUDED.source_name,
         scenario_json = EXCLUDED.scenario_json
       WHERE damini_reports.user_id = EXCLUDED.user_id
       RETURNING id, user_id, title, created_at, source_name, scenario_json`,
      [id, user.userId, body.title!.trim(), createdAt, body.sourceName!.trim(), JSON.stringify(body.scenario)]
    );
    return res.rows[0] ?? null;
  });

  if (!result) {
    return c.json({ error: "Report ID already belongs to another account." }, 409);
  }

  return c.json({ report: result, txid }, 201);
});

app.delete("/api/reports/:id", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);

  const id = c.req.param("id");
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

app.post("/api/realtime/queries", async (c) => {
  const user = await authenticateRequest(c.req.header("Authorization"));
  if (!user) return c.json({ error: "Unauthorized" }, 401);
  if (!realtime) {
    return c.json({ error: "NEON_REALTIME_SECRET is not configured." }, 500);
  }

  const [meters, intervals, reports] = await Promise.all([
    realtime.seal({
      query: rawSql(
        "SELECT id, user_id, label, meter_type, utility, appliances, created_at FROM damini_meters WHERE user_id = $1 ORDER BY created_at ASC",
        [user.userId]
      ),
    }),
    realtime.seal({
      query: rawSql(
        "SELECT id, user_id, interval_type, start_date, end_date, note, created_at FROM damini_context_intervals WHERE user_id = $1 ORDER BY start_date DESC",
        [user.userId]
      ),
    }),
    realtime.seal({
      query: rawSql(
        "SELECT id, user_id, title, created_at, source_name, scenario_json FROM damini_reports WHERE user_id = $1 ORDER BY created_at DESC",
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
