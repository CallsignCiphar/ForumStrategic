CREATE TABLE "email_log" (
	"event_id" text PRIMARY KEY NOT NULL,
	"payload_hash" text NOT NULL,
	"type" text NOT NULL,
	"provider_id" text,
	"mail_id" uuid,
	"recipient_hashes" text[] DEFAULT '{}' NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_suppressions" (
	"email_hash" text PRIMARY KEY NOT NULL,
	"active" boolean NOT NULL,
	"reason" text NOT NULL,
	"event_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "email_outbox" ADD COLUMN "provider" text;--> statement-breakpoint
ALTER TABLE "email_outbox" ADD COLUMN "delivery_state" text DEFAULT 'queued' NOT NULL;--> statement-breakpoint
ALTER TABLE "email_outbox" ADD COLUMN "delivered_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "email_suppressed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "email_delivery_issue" text;--> statement-breakpoint
ALTER TABLE "email_log" ADD CONSTRAINT "email_log_mail_id_email_outbox_id_fk" FOREIGN KEY ("mail_id") REFERENCES "public"."email_outbox"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "email_log_received_idx" ON "email_log" USING btree ("received_at");--> statement-breakpoint
CREATE INDEX "email_log_mail_idx" ON "email_log" USING btree ("mail_id");--> statement-breakpoint
CREATE INDEX "email_outbox_provider_idx" ON "email_outbox" USING btree ("provider_id");
--> statement-breakpoint
UPDATE email_outbox SET delivery_state=CASE WHEN provider_id='suppressed' THEN 'suppressed' WHEN sent_at IS NOT NULL THEN 'accepted' WHEN attempts>=8 THEN 'failed' ELSE 'queued' END;
