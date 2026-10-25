ALTER TABLE "locations" ADD COLUMN "administrative_area" text;--> statement-breakpoint
ALTER TABLE "locations" ADD COLUMN "district" text;--> statement-breakpoint
ALTER TABLE "locations" ADD COLUMN "population" integer DEFAULT 0 NOT NULL;