CREATE TABLE "coauthor_invitations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"submission_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"invited_at" timestamp with time zone DEFAULT now() NOT NULL,
	"responded_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "coauthor_invitations" ADD CONSTRAINT "coauthor_invitations_submission_id_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coauthor_invitations" ADD CONSTRAINT "coauthor_invitations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "coauthor_submission_user_uniq" ON "coauthor_invitations" USING btree ("submission_id","user_id");--> statement-breakpoint
CREATE INDEX "coauthor_user_status_idx" ON "coauthor_invitations" USING btree ("user_id","status");
--> statement-breakpoint
ALTER TABLE coauthor_invitations ADD CONSTRAINT coauthor_status_check CHECK (status IN ('pending','accepted','declined','removed'));
--> statement-breakpoint
ALTER TABLE coauthor_invitations ADD CONSTRAINT coauthor_version_position_check CHECK (version > 0 AND position > 0);
