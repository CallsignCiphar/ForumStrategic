ALTER TABLE "email_outbox" ADD COLUMN "template_key" text;--> statement-breakpoint
ALTER TABLE "email_outbox" ADD COLUMN "template_variables" jsonb;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "template_key" text;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN "template_variables" jsonb;