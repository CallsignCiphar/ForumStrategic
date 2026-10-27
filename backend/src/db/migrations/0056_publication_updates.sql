CREATE TABLE "publication_update_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"request_id" uuid NOT NULL,
	"actor_id" uuid,
	"state" text NOT NULL,
	"message" text NOT NULL,
	"input_hash" text NOT NULL,
	"version" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "publication_update_requests" (
	"id" uuid PRIMARY KEY NOT NULL,
	"post_id" uuid NOT NULL,
	"requester_id" uuid,
	"changes" text NOT NULL,
	"reason" text NOT NULL,
	"attachment_id" uuid,
	"state" text DEFAULT 'open' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"input_hash" text NOT NULL,
	"published_hash" text NOT NULL,
	"resolved_hash" text,
	"response" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "publication_updates_state_check" CHECK ("publication_update_requests"."state" in ('open','in_progress','resolved','declined'))
);
--> statement-breakpoint
ALTER TABLE "publication_update_events" ADD CONSTRAINT "publication_update_events_request_id_publication_update_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."publication_update_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publication_update_events" ADD CONSTRAINT "publication_update_events_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publication_update_requests" ADD CONSTRAINT "publication_update_requests_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publication_update_requests" ADD CONSTRAINT "publication_update_requests_requester_id_users_id_fk" FOREIGN KEY ("requester_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publication_update_requests" ADD CONSTRAINT "publication_update_requests_attachment_id_private_files_id_fk" FOREIGN KEY ("attachment_id") REFERENCES "public"."private_files"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "publication_update_events_request_idx" ON "publication_update_events" USING btree ("request_id","created_at");--> statement-breakpoint
CREATE INDEX "publication_updates_post_created_idx" ON "publication_update_requests" USING btree ("post_id","created_at");--> statement-breakpoint
CREATE INDEX "publication_updates_requester_idx" ON "publication_update_requests" USING btree ("requester_id");--> statement-breakpoint
CREATE INDEX "publication_updates_pending_idx" ON "publication_update_requests" USING btree ("state","created_at") WHERE "publication_update_requests"."state" in ('open','in_progress');--> statement-breakpoint
CREATE UNIQUE INDEX "publication_updates_one_open_idx" ON "publication_update_requests" USING btree ("post_id","requester_id") WHERE "publication_update_requests"."state" in ('open','in_progress');