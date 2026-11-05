CREATE TABLE "admin_export_jobs" (
	"id" uuid PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"requested_by" uuid NOT NULL,
	"session_id" uuid,
	"identity_revision" text NOT NULL,
	"request_digest" text NOT NULL,
	"request_cipher" text,
	"state" text DEFAULT 'queued' NOT NULL,
	"started_at" timestamp with time zone,
	"ready_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"row_count" integer,
	"file_bytes" integer,
	"payload_cipher" text,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admin_export_kind" CHECK ("admin_export_jobs"."kind" in ('USERS','ACTIVITY_LOGS')),
	CONSTRAINT "admin_export_state" CHECK ("admin_export_jobs"."state" in ('queued','running','ready','failed','cancelled','expired')),
	CONSTRAINT "admin_export_row_limit" CHECK ("admin_export_jobs"."row_count" is null or ("admin_export_jobs"."row_count">=0 and "admin_export_jobs"."row_count"<=10000)),
	CONSTRAINT "admin_export_byte_limit" CHECK ("admin_export_jobs"."file_bytes" is null or ("admin_export_jobs"."file_bytes">0 and "admin_export_jobs"."file_bytes"<=33554432)),
	CONSTRAINT "admin_export_ready_private" CHECK ("admin_export_jobs"."state"<>'ready' or ("admin_export_jobs"."payload_cipher" is not null and "admin_export_jobs"."ready_at" is not null and "admin_export_jobs"."expires_at">"admin_export_jobs"."ready_at" and "admin_export_jobs"."row_count" is not null and "admin_export_jobs"."file_bytes" is not null))
);
--> statement-breakpoint
ALTER TABLE "admin_export_jobs" ADD CONSTRAINT "admin_export_jobs_requested_by_users_id_fk" FOREIGN KEY ("requested_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_export_jobs" ADD CONSTRAINT "admin_export_jobs_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "admin_export_owner_created_idx" ON "admin_export_jobs" USING btree ("requested_by","created_at");--> statement-breakpoint
CREATE INDEX "admin_export_state_created_idx" ON "admin_export_jobs" USING btree ("state","created_at");--> statement-breakpoint
CREATE INDEX "audit_search_trgm_idx" ON "audit_log" USING gin ((coalesce(actor_name,'') || ' ' || coalesce(actor_email,'') || ' ' || action || ' ' || coalesce(target_label,'') || ' ' || coalesce(target_type,'') || ' ' || coalesce(target_id,'') || ' ' || coalesce(url,'') || ' ' || coalesce(ip,'')) gin_trgm_ops);