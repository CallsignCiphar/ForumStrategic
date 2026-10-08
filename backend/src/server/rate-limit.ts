import { sql } from "drizzle-orm";
import { db } from "@/db/client";
import { tooMany } from "./http";

/** Fixed-window limiter stored in Postgres (swap for Redis at scale). Throws 429 when exceeded. */
export async function limit(key: string, max: number, windowSec: number) {
  const r = await db.execute<{ count: number }>(sql`
    INSERT INTO rate_limits (key, count, reset_at) VALUES (${key}, 1, now() + make_interval(secs => ${windowSec}))
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limits.reset_at < now() THEN 1 ELSE rate_limits.count + 1 END,
      reset_at = CASE WHEN rate_limits.reset_at < now() THEN now() + make_interval(secs => ${windowSec}) ELSE rate_limits.reset_at END
    RETURNING count`);
  if ((r.rows[0]?.count ?? 0) > max) throw tooMany();
}
