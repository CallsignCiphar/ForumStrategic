ALTER TABLE "globe_status_entries" ADD COLUMN "headline" text;--> statement-breakpoint
ALTER TABLE "globe_status_entries" ADD COLUMN "reviewed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "globe_status_entries" ADD CONSTRAINT "globe_status_level_check" CHECK ("globe_status_entries"."status" in ('active_conflict','high_tension','watch','stable'));--> statement-breakpoint
ALTER TABLE "globe_status_entries" ADD CONSTRAINT "globe_status_headline_check" CHECK ("globe_status_entries"."headline" is null or length(btrim("globe_status_entries"."headline")) between 1 and 80);