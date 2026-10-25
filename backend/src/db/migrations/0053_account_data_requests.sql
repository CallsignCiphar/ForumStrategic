CREATE TABLE "account_exports" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"state" text DEFAULT 'queued' NOT NULL,
	"identity_revision" text NOT NULL,
	"payload" text,
	"token_hash" text,
	"mail_id" uuid,
	"attempts" integer DEFAULT 0 NOT NULL,
	"error" text,
	"ready_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account_onboarding" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"agreement_read_version" text,
	"agreement_read_at" timestamp with time zone,
	"dismissed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account_request_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"request_id" uuid NOT NULL,
	"actor_id" uuid,
	"kind" text NOT NULL,
	"message" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account_requests" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"state" text DEFAULT 'pending' NOT NULL,
	"reason" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account_exports" ADD CONSTRAINT "account_exports_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account_onboarding" ADD CONSTRAINT "account_onboarding_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account_request_events" ADD CONSTRAINT "account_request_events_request_id_account_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."account_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account_request_events" ADD CONSTRAINT "account_request_events_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account_requests" ADD CONSTRAINT "account_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "account_exports_user_created_idx" ON "account_exports" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "account_exports_state_idx" ON "account_exports" USING btree ("state","created_at");--> statement-breakpoint
CREATE INDEX "account_request_events_request_idx" ON "account_request_events" USING btree ("request_id","created_at");--> statement-breakpoint
CREATE INDEX "account_requests_state_idx" ON "account_requests" USING btree ("state","created_at");--> statement-breakpoint
CREATE INDEX "account_requests_user_idx" ON "account_requests" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "account_requests_one_open_idx" ON "account_requests" USING btree ("user_id") WHERE "account_requests"."state" in ('pending','in_review','waiting_owner');
--> statement-breakpoint
ALTER TABLE account_exports ADD CONSTRAINT account_exports_state_check CHECK(state IN ('queued','ready','failed','expired','cancelled'));
--> statement-breakpoint
ALTER TABLE account_requests ADD CONSTRAINT account_requests_state_check CHECK(state IN ('pending','in_review','waiting_owner','closed','withdrawn'));
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON account_exports,account_onboarding,account_requests,account_request_events TO psf_app;
