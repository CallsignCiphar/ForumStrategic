ALTER TABLE "review_assignments" ADD COLUMN "scores" jsonb;--> statement-breakpoint
ALTER TABLE "review_assignments" ADD COLUMN "draft_revision" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "submission_versions" ADD COLUMN "doc" jsonb;--> statement-breakpoint
ALTER TABLE "submission_versions" ADD COLUMN "metadata" jsonb;--> statement-breakpoint
ALTER TABLE "submission_versions" ADD COLUMN "frozen_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "submissions" ADD COLUMN "edit_revision" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "submissions" ADD COLUMN "details" jsonb DEFAULT '{}'::jsonb NOT NULL;