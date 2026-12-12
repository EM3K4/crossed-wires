import { getDatabase } from "@netlify/database";
import { ApiError } from "./http.ts";

// Thin wrapper around Netlify Database (managed Postgres).
// We use `db.pool` (a standard pg.Pool) so every query is explicitly parameterised
// and transactions stay on one connection.

export interface Queryable {
  query(text: string, params?: unknown[]): Promise<{ rows: any[]; rowCount: number | null }>;
}

interface PoolLike extends Queryable {
  connect(): Promise<Queryable & { release(): void }>;
}

let pool: PoolLike | undefined;

function getPool(): PoolLike {
  if (pool) return pool;
  try {
    pool = getDatabase().pool as unknown as PoolLike;
    return pool;
  } catch (err) {
    console.error("Netlify Database is not available:", err);
    throw new ApiError(
      503,
      "The database isn't available yet. If this is a new site, make sure the first deploy finished and the migration was applied.",
      "database_unavailable",
    );
  }
}

export async function query<T = any>(text: string, params: unknown[] = [], db?: Queryable): Promise<T[]> {
  const runner = db ?? getPool();
  const result = await runner.query(text, params);
  return result.rows as T[];
}

export async function tx<T>(fn: (db: Queryable) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // The original error is the one that matters.
    }
    throw err;
  } finally {
    client.release();
  }
}
