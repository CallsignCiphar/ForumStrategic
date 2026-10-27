ALTER TABLE "newsroom_posts" ADD COLUMN "deleted_from_status" text;--> statement-breakpoint
ALTER TABLE "newsroom_posts" ADD COLUMN "deleted_scheduled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "newsroom_posts" ADD COLUMN "purged_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "newsroom_deleted_retention_idx" ON "newsroom_posts" USING btree ("deleted_at") WHERE "newsroom_posts"."status"='deleted' and "newsroom_posts"."purged_at" is null;