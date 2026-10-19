ALTER TABLE "post_revisions" ADD COLUMN "full_snapshot" jsonb;--> statement-breakpoint
ALTER TABLE "post_revisions" ADD COLUMN "note" text;--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "public_updated_at" timestamp with time zone;