ALTER TABLE "posts" ADD COLUMN "active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "deactivated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "deactivated_by" uuid;--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "reactivation_requested_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "reactivation_requested_by" uuid;--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "reactivation_revision" text;--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_deactivated_by_users_id_fk" FOREIGN KEY ("deactivated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_reactivation_requested_by_users_id_fk" FOREIGN KEY ("reactivation_requested_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "posts_inactive_idx" ON "posts" USING btree ("updated_at") WHERE "posts"."active"=false and "posts"."purged_at" is null;
--> statement-breakpoint
-- Extend reserved administrator definitions only; preserve account grants and custom-role definitions.
UPDATE platform_roles SET permissions=ARRAY(SELECT DISTINCT p FROM unnest(permissions || ARRAY['articles.deactivate','articles.hard_delete','reports.deactivate','reports.hard_delete','research.deactivate','research.hard_delete']) p ORDER BY p),version=version+1,updated_at=now()
WHERE key IN ('admin','super_admin') AND NOT permissions @> ARRAY['articles.deactivate','articles.hard_delete','reports.deactivate','reports.hard_delete','research.deactivate','research.hard_delete'];
