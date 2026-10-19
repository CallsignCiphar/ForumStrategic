import { appendAudit } from "@/server/audit";
/**
 * Create (or promote) the first super admin — the only way to grant super_admin.
 *   pnpm db:create-admin you@example.com "Your Name"
 * Prints a one-time random password; change it after first sign-in and turn on 2FA.
 */
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { hashPassword } from "../server/password";
import * as schema from "./schema";

const [email, ...nameParts] = process.argv.slice(2);
if (!email || !email.includes("@")) { console.error("Usage: pnpm db:create-admin <email> <name>"); process.exit(1); }
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema });
const [existing] = await db.select().from(schema.users).where(eq(schema.users.email, email.toLowerCase())).limit(1);
let id = existing?.id;
let password: string | null = null;
if (!id) {
  password = randomBytes(15).toString("base64url");
  const [u] = await db.insert(schema.users).values({ email: email.toLowerCase(), name: nameParts.join(" ") || "Administrator", passwordHash: await hashPassword(password), emailVerifiedAt: new Date(), passwordChangedAt: new Date() }).returning();
  id = u.id;
  await db.insert(schema.profiles).values({ userId: id, slug: `admin-${id.slice(0, 8)}` });
}
await db.insert(schema.userRoles).values({ userId: id!, role: "super_admin" }).onConflictDoNothing();
await appendAudit(null,{ action: "user.super_admin_created_cli", targetType: "user", targetId: id! },db);
console.log(`✓ ${email} is a super admin.${password ? `\n  One-time password: ${password}\n  Sign in, change it, and enable two-factor authentication.` : ""}`);
await pool.end();
