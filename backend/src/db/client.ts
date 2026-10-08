import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

/** One pool per process (survives dev hot reloads). Connects as the least-privilege app role. */
const g = globalThis as unknown as { __psfPool?: Pool };
export const pool =
  g.__psfPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    statement_timeout: 10_000,
  });
if (process.env.NODE_ENV !== "production") g.__psfPool = pool;

export const db = drizzle(pool, { schema });
export { schema };
