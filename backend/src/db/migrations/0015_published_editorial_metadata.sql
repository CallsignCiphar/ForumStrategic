ALTER TABLE "post_revisions" ADD COLUMN "publication" jsonb;--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "publication" jsonb;