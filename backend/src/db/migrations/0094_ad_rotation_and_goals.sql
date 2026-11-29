ALTER TABLE "ad_campaigns" ADD COLUMN "impression_goal" integer;--> statement-breakpoint
ALTER TABLE "ad_placements" ADD COLUMN "rotation_seconds" integer DEFAULT 6 NOT NULL;--> statement-breakpoint
ALTER TABLE "ad_campaigns" ADD CONSTRAINT "ad_campaign_impression_goal_check" CHECK ("ad_campaigns"."impression_goal" is null or "ad_campaigns"."impression_goal" between 1 and 1000000000);--> statement-breakpoint
ALTER TABLE "ad_placements" ADD CONSTRAINT "ad_placement_rotation_seconds_check" CHECK ("ad_placements"."rotation_seconds" between 5 and 30);