import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
  __arenaNextJsPostgresqlUrl?: string;
};

if (!globalForDb.__arenaNextJsPostgresqlPool || globalForDb.__arenaNextJsPostgresqlUrl !== databaseUrl) {
  globalForDb.__arenaNextJsPostgresqlPool = new Pool({
    connectionString: databaseUrl,
  });
  globalForDb.__arenaNextJsPostgresqlUrl = databaseUrl;
}

export const pool = globalForDb.__arenaNextJsPostgresqlPool;
export const db = drizzle(pool);
