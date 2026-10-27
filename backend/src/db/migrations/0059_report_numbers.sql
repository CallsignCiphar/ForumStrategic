CREATE TABLE "report_number_counters" (
	"year" integer PRIMARY KEY NOT NULL,
	"sequence" integer NOT NULL,
	CONSTRAINT "report_counter_bounds" CHECK ("report_number_counters"."year" between 1900 and 9999 and "report_number_counters"."sequence" between 1 and 99999999)
);
--> statement-breakpoint
CREATE TABLE "report_numbers" (
	"number" text PRIMARY KEY NOT NULL,
	"post_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "report_number_format" CHECK ("report_numbers"."number" ~ '^PSF-R-[0-9]{4}-[0-9]{3,8}$')
);
--> statement-breakpoint
ALTER TABLE "report_numbers" ADD CONSTRAINT "report_numbers_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "report_numbers_post_idx" ON "report_numbers" USING btree ("post_id");