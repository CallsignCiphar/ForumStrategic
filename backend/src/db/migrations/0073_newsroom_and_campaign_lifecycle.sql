ALTER TABLE "ad_campaigns" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ad_campaigns" ADD COLUMN "deleted_by" uuid;--> statement-breakpoint
ALTER TABLE "ad_campaigns" ADD COLUMN "deleted_from_state" text;--> statement-breakpoint
ALTER TABLE "ad_campaigns" ADD COLUMN "purged_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ad_placements" ADD COLUMN "topic_scope" text DEFAULT 'all' NOT NULL;--> statement-breakpoint
ALTER TABLE "ad_placements" ADD COLUMN "topic_slugs" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "ad_placements" ADD COLUMN "subtopic_paths" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "newsroom_posts" ADD COLUMN "type" text DEFAULT 'Update' NOT NULL;--> statement-breakpoint
ALTER TABLE "newsroom_posts" ADD COLUMN "active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "newsroom_posts" ADD COLUMN "deactivated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "newsroom_posts" ADD COLUMN "deactivated_by" uuid;--> statement-breakpoint
ALTER TABLE "ad_campaigns" ADD CONSTRAINT "ad_campaigns_deleted_by_users_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "newsroom_posts" ADD CONSTRAINT "newsroom_posts_deactivated_by_users_id_fk" FOREIGN KEY ("deactivated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ad_campaign_deleted_idx" ON "ad_campaigns" USING btree ("deleted_at") WHERE "ad_campaigns"."deleted_at" is not null and "ad_campaigns"."purged_at" is null;--> statement-breakpoint
CREATE INDEX "newsroom_inactive_idx" ON "newsroom_posts" USING btree ("updated_at") WHERE "newsroom_posts"."active"=false and "newsroom_posts"."purged_at" is null;--> statement-breakpoint
ALTER TABLE "ad_placements" ADD CONSTRAINT "ad_placement_topic_scope_check" CHECK ("ad_placements"."topic_scope" in ('all','selected') and (("ad_placements"."topic_scope"='all' and cardinality("ad_placements"."topic_slugs")=0 and cardinality("ad_placements"."subtopic_paths")=0) or ("ad_placements"."topic_scope"='selected' and cardinality("ad_placements"."topic_slugs")+cardinality("ad_placements"."subtopic_paths")>0)));--> statement-breakpoint
ALTER TABLE "newsroom_posts" ADD CONSTRAINT "newsroom_type_check" CHECK ("newsroom_posts"."type" in ('Update','Press release','Event'));
--> statement-breakpoint
-- Add only new capabilities to reserved administrator definitions. Account grants/custom roles are unchanged.
UPDATE platform_roles SET permissions=ARRAY(SELECT DISTINCT p FROM unnest(permissions || ARRAY['newsroom.deactivate','newsroom.hard_delete','ads.delete','ads.hard_delete','cms.deactivate','cms.delete','cms.hard_delete']) p ORDER BY p),version=version+1,updated_at=now() WHERE system=true AND key IN ('admin','super_admin') AND NOT permissions @> ARRAY['newsroom.deactivate','newsroom.hard_delete','ads.delete','ads.hard_delete','cms.deactivate','cms.delete','cms.hard_delete'];
