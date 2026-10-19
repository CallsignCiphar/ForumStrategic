import { asc,ilike } from "drizzle-orm";
import { db,schema } from "@/db/client";
import { api } from "@/server/route";
import { requireUser } from "@/server/session";
import { ok } from "@/server/http";
/** Standard geography is imported by a developer; administrators do not create political groupings. */
export const GET=api(async req=>{await requireUser(req,"globe.manage");return ok({items:await db.select().from(schema.locations).where(ilike(schema.locations.id,"country-%")).orderBy(asc(schema.locations.name)),editable:false});});
