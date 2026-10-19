CREATE TABLE "ad_slots" (
	"key" text PRIMARY KEY NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inbox_blocks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"thread_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"hash" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inbox_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"thread_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"body" text NOT NULL,
	"actor_id" uuid,
	"actor_name" text NOT NULL,
	"mail_id" uuid,
	"from_address" text,
	"request_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inbox_threads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" bigserial NOT NULL,
	"source" text NOT NULL,
	"page_url" text NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"subject" text NOT NULL,
	"fields" jsonb NOT NULL,
	"status" text DEFAULT 'new' NOT NULL,
	"assigned_to" uuid,
	"attachment_id" uuid,
	"country" text,
	"ip_hash" text,
	"email_hash" text NOT NULL,
	"request_id" uuid NOT NULL,
	"request_hash" text NOT NULL,
	"privacy_version" text NOT NULL,
	"acknowledgement_id" uuid,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inbox_threads_number_unique" UNIQUE("number"),
	CONSTRAINT "inbox_threads_request_id_unique" UNIQUE("request_id")
);
--> statement-breakpoint
ALTER TABLE "email_outbox" ADD COLUMN "from_address" text;--> statement-breakpoint
ALTER TABLE "email_outbox" ADD COLUMN "reply_to_address" text;--> statement-breakpoint
ALTER TABLE "inbox_blocks" ADD CONSTRAINT "inbox_blocks_thread_id_inbox_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."inbox_threads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inbox_entries" ADD CONSTRAINT "inbox_entries_thread_id_inbox_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."inbox_threads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inbox_entries" ADD CONSTRAINT "inbox_entries_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inbox_entries" ADD CONSTRAINT "inbox_entries_mail_id_email_outbox_id_fk" FOREIGN KEY ("mail_id") REFERENCES "public"."email_outbox"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inbox_threads" ADD CONSTRAINT "inbox_threads_assigned_to_users_id_fk" FOREIGN KEY ("assigned_to") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inbox_threads" ADD CONSTRAINT "inbox_threads_attachment_id_private_files_id_fk" FOREIGN KEY ("attachment_id") REFERENCES "public"."private_files"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inbox_threads" ADD CONSTRAINT "inbox_threads_acknowledgement_id_email_outbox_id_fk" FOREIGN KEY ("acknowledgement_id") REFERENCES "public"."email_outbox"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "inbox_blocks_thread_kind_idx" ON "inbox_blocks" USING btree ("thread_id","kind");--> statement-breakpoint
CREATE INDEX "inbox_blocks_lookup_idx" ON "inbox_blocks" USING btree ("kind","hash","active");--> statement-breakpoint
CREATE INDEX "inbox_entries_thread_idx" ON "inbox_entries" USING btree ("thread_id","created_at","id");--> statement-breakpoint
CREATE UNIQUE INDEX "inbox_entries_request_idx" ON "inbox_entries" USING btree ("thread_id","request_id");--> statement-breakpoint
CREATE INDEX "inbox_source_created_idx" ON "inbox_threads" USING btree ("source","created_at","id");--> statement-breakpoint
CREATE INDEX "inbox_status_assigned_idx" ON "inbox_threads" USING btree ("status","assigned_to");--> statement-breakpoint
ALTER TABLE inbox_threads ADD CONSTRAINT inbox_source_check CHECK (source IN ('contact','corrections','advertise','copyright'));
ALTER TABLE inbox_threads ADD CONSTRAINT inbox_status_check CHECK (status IN ('new','open','replied','closed','spam'));
ALTER TABLE inbox_threads ADD CONSTRAINT inbox_version_check CHECK (version > 0);
ALTER TABLE inbox_entries ADD CONSTRAINT inbox_entry_kind_check CHECK (kind IN ('note','reply','status','assignment','unblock'));
ALTER TABLE inbox_blocks ADD CONSTRAINT inbox_block_kind_check CHECK (kind IN ('email','ip'));
--> statement-breakpoint
CREATE FUNCTION psf_inbox_original_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF ROW(NEW.source,NEW.page_url,NEW.name,NEW.email,NEW.subject,NEW.fields,NEW.attachment_id,NEW.country,NEW.ip_hash,NEW.email_hash,NEW.request_id,NEW.request_hash,NEW.privacy_version,NEW.created_at)
 IS DISTINCT FROM ROW(OLD.source,OLD.page_url,OLD.name,OLD.email,OLD.subject,OLD.fields,OLD.attachment_id,OLD.country,OLD.ip_hash,OLD.email_hash,OLD.request_id,OLD.request_hash,OLD.privacy_version,OLD.created_at)
 THEN RAISE EXCEPTION 'The original enquiry cannot be changed'; END IF;
 RETURN NEW;
END; $$;
--> statement-breakpoint
CREATE TRIGGER inbox_original_immutable BEFORE UPDATE ON inbox_threads FOR EACH ROW EXECUTE FUNCTION psf_inbox_original_immutable();
--> statement-breakpoint
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='psf_app') THEN
  REVOKE DELETE ON inbox_threads FROM psf_app;
  REVOKE UPDATE,DELETE ON inbox_entries FROM psf_app;
 END IF;
END $$;
--> statement-breakpoint
INSERT INTO ad_slots(key) VALUES ('home_leaderboard_1'),('home_sponsor_carousel'),('topic_banner'),('article_inline'),('article_sidebar'),('newsroom_sidebar'),('reports_banner'),('global_watch_banner');
