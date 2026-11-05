import { and, eq, gt, sql } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { sha256 } from "./crypto";
import { HttpError } from "./http";
import {turnstileRuntime} from "./provider-runtime";
import { validateChallenge } from "./signup-security";

const key = (ip: string) => "login-failures:" + sha256(ip);
export async function checkLoginChallenge(ip: string, accountFailures: number, token?: string) {
  const [row] = await db.select({ count: schema.rateLimits.count }).from(schema.rateLimits).where(and(eq(schema.rateLimits.key, key(ip)), gt(schema.rateLimits.resetAt, new Date())));
  if (Math.max(accountFailures, row?.count ?? 0) < 2) return;
  // Local Mailpit development has no third-party widget; production always fails closed.
  if (process.env.NODE_ENV !== "production" && !(await turnstileRuntime()).secret) return;
  if (!token) throw new HttpError(401, "challenge_required", "Complete the verification check before trying again.", "challengeToken");
  await validateChallenge(token, "login");
}
export async function recordLoginFailure(ip: string) {
  await db.execute(sql`insert into rate_limits(key,count,reset_at) values(${key(ip)},1,now()+interval '15 minutes')
    on conflict(key) do update set count=case when rate_limits.reset_at<=now() then 1 else rate_limits.count+1 end,
    reset_at=case when rate_limits.reset_at<=now() then now()+interval '15 minutes' else rate_limits.reset_at end`);
}
