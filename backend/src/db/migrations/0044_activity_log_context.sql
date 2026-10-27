CREATE TABLE "security_audit_buckets" (
	"key" text PRIMARY KEY NOT NULL,
	"window_ends_at" timestamp with time zone NOT NULL,
	"event" jsonb NOT NULL,
	"count" integer DEFAULT 1 NOT NULL,
	"last_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN "actor_name" text;--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN "actor_type" text;--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN "actor_roles" jsonb;--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN "target_label" text;--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN "url" text;--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN "method" text;--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN "result" text;--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN "country" text;--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN "city" text;--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN "browser" text;--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN "os" text;--> statement-breakpoint
ALTER TABLE "audit_log" ADD COLUMN "device" text;--> statement-breakpoint
CREATE INDEX "security_audit_due_idx" ON "security_audit_buckets" USING btree ("window_ends_at");--> statement-breakpoint
CREATE INDEX "audit_action_idx" ON "audit_log" USING btree ("action");--> statement-breakpoint
CREATE INDEX "audit_actor_idx" ON "audit_log" USING btree ("actor_id");