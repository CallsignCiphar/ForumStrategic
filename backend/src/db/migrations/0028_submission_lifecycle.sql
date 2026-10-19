ALTER TYPE "public"."submission_status" ADD VALUE 'deleted';--> statement-breakpoint
ALTER TYPE "public"."submission_status" ADD VALUE 'editor_decision';--> statement-breakpoint
ALTER TABLE "submissions" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "submissions" ADD COLUMN "deleted_by" uuid;--> statement-breakpoint
ALTER TABLE "submissions" ADD COLUMN "deleted_from_status" text;--> statement-breakpoint
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_deleted_by_users_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;