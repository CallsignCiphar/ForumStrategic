ALTER TABLE "contributor_applications" ADD COLUMN "signup_context" jsonb;--> statement-breakpoint
ALTER TABLE "contributor_applications" ADD COLUMN "submission_context" jsonb;--> statement-breakpoint
ALTER TABLE "contributor_applications" ADD COLUMN "form_started_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "contributor_applications" ADD COLUMN "completion_seconds" integer;--> statement-breakpoint
ALTER TABLE "submissions" ADD COLUMN "submission_context" jsonb;
--> statement-breakpoint
UPDATE contributor_applications SET form_started_at=CASE WHEN status='returned' THEN coalesce(decided_at,created_at) ELSE created_at END;
