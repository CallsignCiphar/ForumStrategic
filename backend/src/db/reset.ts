/** Wipe all data (keeps the schema). Development only. Runs as the schema owner. */
import { Pool } from "pg";

if (process.env.NODE_ENV === "production") throw new Error("Refusing to reset production.");
const pool = new Pool({ connectionString: process.env.DATABASE_OWNER_URL });
const { rows } = await pool.query<{ tablename: string }>("select tablename from pg_tables where schemaname = 'public' and tablename not like '__drizzle%'");
await pool.query(`TRUNCATE ${rows.map((r) => `"${r.tablename}"`).join(", ")} RESTART IDENTITY CASCADE`);
await pool.query("ALTER SEQUENCE submission_code_seq RESTART WITH 1043");
console.log(`✓ reset ${rows.length} tables`);
await pool.end();
