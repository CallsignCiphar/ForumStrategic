ALTER TABLE "review_assignments" ADD COLUMN "reassignment_reason" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "status_version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "status_changed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "status_changed_by" uuid;