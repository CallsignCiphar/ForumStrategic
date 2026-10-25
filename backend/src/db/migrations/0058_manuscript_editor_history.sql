ALTER TABLE "submission_versions" ADD COLUMN "edited_by" uuid;--> statement-breakpoint
ALTER TABLE "submission_versions" ADD COLUMN "edit_reason" text;--> statement-breakpoint
ALTER TABLE "submission_versions" ADD CONSTRAINT "submission_versions_edited_by_users_id_fk" FOREIGN KEY ("edited_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;