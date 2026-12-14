import pg, { type QueryResultRow } from "pg";
import { attachDatabasePool } from "@vercel/functions";

const { Pool } = pg;

const GLOBAL_POOL_KEY = "__cielPgPool";

interface CachedPool {
  url: string;
  pool: pg.Pool;
}

export function normalizePgConnectionString(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return trimmed;
  try {
    const u = new URL(trimmed);
    const mode = (u.searchParams.get("sslmode") || "").toLowerCase();
    const compat = (u.searchParams.get("uselibpqcompat") || "").toLowerCase();
    if (
      compat !== "true" &&
      (mode === "require" || mode === "prefer" || mode === "verify-ca")
    ) {
      u.searchParams.set("sslmode", "verify-full");
    }
    return u.toString();
  } catch {
    return trimmed.replace(
      /([?&]sslmode=)(?:prefer|require|verify-ca)(?=&|$)/i,
      "$1verify-full"
    );
  }
}

export function isNeonConfigured(): boolean {
  if (process.env.CIEL_USE_LOCAL_DEMO === "1") return false;
  return Boolean((process.env.DATABASE_URL || "").trim());
}

/**
 * Lazily returns a cached node-postgres Pool bound to Vercel Fluid compute lifecycle.
 * Returns null in local portfolio demo mode when DATABASE_URL is unset.
 */
export function getPgPool(): pg.Pool | null {
  if (!isNeonConfigured()) return null;

  const url = normalizePgConnectionString(process.env.DATABASE_URL!);
  const g = globalThis as unknown as Record<string, CachedPool | undefined>;
  const cached = g[GLOBAL_POOL_KEY];
  if (cached && cached.url === url && cached.pool) {
    return cached.pool;
  }

  if (cached?.pool) {
    cached.pool.end().catch(() => {});
  }

  const pool = new Pool({
    connectionString: url,
    max: 5,
    idleTimeoutMillis: 10000,
  });

  pool.on("error", (err) => {
    console.error("[Ciel Neon Pool] Idle error:", err.message);
  });

  attachDatabasePool(pool);
  g[GLOBAL_POOL_KEY] = { url, pool };
  return pool;
}

export async function queryRows<T extends QueryResultRow = QueryResultRow>(
  sql: string,
  params: unknown[] = []
): Promise<T[] | null> {
  const pool = getPgPool();
  if (!pool) return null;
  const res = await pool.query<T>(sql, params);
  return res.rows;
}
