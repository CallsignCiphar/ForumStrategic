ALTER TABLE "inbox_threads" ADD COLUMN "region" text;--> statement-breakpoint
ALTER TABLE "inbox_threads" ADD COLUMN "city" text;--> statement-breakpoint
ALTER TABLE "inbox_threads" ADD COLUMN "ip" "inet";--> statement-breakpoint
ALTER TABLE "inbox_threads" ADD COLUMN "terms_version" text;--> statement-breakpoint
CREATE INDEX "inbox_ip_created_idx" ON "inbox_threads" USING btree ("ip","created_at") WHERE "inbox_threads"."ip" is not null;