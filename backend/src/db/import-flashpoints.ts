/**
 * Load the 17 prepared Atlas flashpoints into production as UNPUBLISHED drafts.
 *   tsx src/db/import-flashpoints.ts
 * They were written for the preview and have not been fact-checked: an editor must review each one in
 * Portal → Atlas flashpoints, correct it, and tick "Published" before it appears on the site.
 * Safe to re-run: existing flashpoints (and editors' changes) are never overwritten.
 */
import { pool, db, schema } from "@/db/client";
import { FLASHPOINTS } from "../../../frontend/src/mock/flashpoints";

let added = 0;
for (const f of FLASHPOINTS) {
  const res = await db.insert(schema.flashpoints).values({
    id: f.id, name: f.name, short: f.short, status: f.status, region: f.region, parties: f.parties,
    lon: f.coord[0], lat: f.coord[1], radiusLon: f.radius[0], radiusLat: f.radius[1], summary: f.summary,
    milestones: f.milestones, whyItMatters: f.whyItMatters, storySlugs: f.storySlugs, trackerSlug: null,
    published: false, reviewedAt: null,
  }).onConflictDoNothing().returning({ id: schema.flashpoints.id });
  added += res.length;
}
console.log(`✓ ${added} flashpoints added as unpublished drafts (${FLASHPOINTS.length - added} already existed). Review and publish them in Portal → Atlas flashpoints.`);
await pool.end();
