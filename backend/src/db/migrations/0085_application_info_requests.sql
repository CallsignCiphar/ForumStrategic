CREATE TABLE "application_info_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"message" text NOT NULL,
	"asked_by" uuid,
	"asked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reply" text,
	"replied_at" timestamp with time zone,
	"reply_file_id" uuid,
	"had_attachment" boolean DEFAULT false NOT NULL,
	"closed_at" timestamp with time zone,
	CONSTRAINT "application_info_message_bounds" CHECK (char_length(btrim("application_info_requests"."message")) between 20 and 2000),
	CONSTRAINT "application_info_reply_bounds" CHECK ("application_info_requests"."reply" is null or char_length(btrim("application_info_requests"."reply")) between 1 and 2000),
	CONSTRAINT "application_info_reply_time" CHECK (("application_info_requests"."reply" is null)=("application_info_requests"."replied_at" is null)),
	CONSTRAINT "application_info_attachment_marker" CHECK ("application_info_requests"."reply_file_id" is null or "application_info_requests"."had_attachment")
);
--> statement-breakpoint
ALTER TABLE "private_files" ADD COLUMN "application_info_request_id" uuid;--> statement-breakpoint
ALTER TABLE "application_info_requests" ADD CONSTRAINT "application_info_requests_application_id_contributor_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."contributor_applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "application_info_requests" ADD CONSTRAINT "application_info_requests_asked_by_users_id_fk" FOREIGN KEY ("asked_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "application_info_requests" ADD CONSTRAINT "application_info_requests_reply_file_id_private_files_id_fk" FOREIGN KEY ("reply_file_id") REFERENCES "public"."private_files"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "application_info_application_idx" ON "application_info_requests" USING btree ("application_id","asked_at");--> statement-breakpoint
CREATE UNIQUE INDEX "application_info_one_open" ON "application_info_requests" USING btree ("application_id") WHERE "application_info_requests"."replied_at" is null and "application_info_requests"."closed_at" is null;--> statement-breakpoint
ALTER TABLE "private_files" ADD CONSTRAINT "private_files_application_info_request_id_application_info_requests_id_fk" FOREIGN KEY ("application_info_request_id") REFERENCES "public"."application_info_requests"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "private_files_application_info_idx" ON "private_files" USING btree ("application_info_request_id");--> statement-breakpoint
ALTER TABLE "private_files" ADD CONSTRAINT "private_files_info_purpose" CHECK ("private_files"."application_info_request_id" is null or "private_files"."purpose"='application_response');
--> statement-breakpoint
REVOKE ALL ON TABLE "application_info_requests" FROM PUBLIC, psf_app;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON TABLE "application_info_requests" TO psf_app;
