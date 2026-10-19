ALTER TYPE "public"."submission_status" ADD VALUE 'returned_formatting';--> statement-breakpoint
ALTER TYPE "public"."submission_status" ADD VALUE 'minor_edits';--> statement-breakpoint
ALTER TABLE "review_assignments" ADD COLUMN "comments_doc" jsonb;--> statement-breakpoint
ALTER TABLE "review_assignments" ADD COLUMN "passage_comments" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "review_assignments" ADD COLUMN "decline_reason" text;--> statement-breakpoint
ALTER TABLE "review_assignments" ADD COLUMN "suggested_reviewer" text;--> statement-breakpoint
ALTER TABLE "review_assignments" ADD COLUMN "accepted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "review_assignments" ADD COLUMN "last_reminder_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "review_assignments" ADD COLUMN "reminder_keys" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "submissions" ADD COLUMN "screening" jsonb;--> statement-breakpoint
ALTER TABLE "submissions" ADD COLUMN "reviewed_version" integer;