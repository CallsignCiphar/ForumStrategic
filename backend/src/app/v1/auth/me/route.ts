import {and,count,eq,isNull} from "drizzle-orm";
import { db, schema } from "@/db/client";
import { ok } from "@/server/http";
import { api } from "@/server/route";
import { getUser, publicUser } from "@/server/session";

/** Current user, or { user: null }. Never errors for signed-out visitors. */
export const GET = api(async (req) => {
  const u = await getUser(req);
  if (!u) return ok({ user: null });
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, u.id)).limit(1);
  const applications = await db.select({id:schema.contributorApplications.id,track:schema.contributorApplications.track,status:schema.contributorApplications.status}).from(schema.contributorApplications).where(eq(schema.contributorApplications.userId,u.id));
  const mfaPending=u.mfaEnabled&&!u.mfaPassed;
  const includeSecurity=!mfaPending && new URL(req.url).searchParams.get('security')==='1';
  let security:{passwordChangedAt:Date|null;recoveryCodesRemaining:number}|undefined;
  if(includeSecurity) {
    const [[password],[recovery]]=await Promise.all([
      db.select({passwordChangedAt:schema.users.passwordChangedAt}).from(schema.users).where(eq(schema.users.id,u.id)),
      db.select({remaining:count()}).from(schema.mfaRecoveryCodes).where(and(eq(schema.mfaRecoveryCodes.userId,u.id),isNull(schema.mfaRecoveryCodes.usedAt))),
    ]);
    security={passwordChangedAt:password?.passwordChangedAt??null,recoveryCodesRemaining:recovery.remaining};
  }
  return ok({ user: { ...publicUser(u), mfaPending, ...security }, profile: profile ?? null, applications });
});
