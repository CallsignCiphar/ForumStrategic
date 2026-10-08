import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";

/** Applies SQL migrations as the schema owner. Run: pnpm db:migrate */
const pool = new Pool({ connectionString: process.env.DATABASE_OWNER_URL });
await migrate(drizzle(pool), { migrationsFolder: new URL("./migrations", import.meta.url).pathname });
await pool.end();
console.log("✓ migrations applied");
