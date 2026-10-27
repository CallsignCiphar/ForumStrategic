CREATE TABLE "globe_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"default_range" text DEFAULT '90' NOT NULL,
	"coverage_on" boolean DEFAULT true NOT NULL,
	"status_on" boolean DEFAULT true NOT NULL,
	"borders_on" boolean DEFAULT true NOT NULL,
	"rotation_speed" double precision DEFAULT 5 NOT NULL,
	"home_enabled" boolean DEFAULT true NOT NULL,
	"disclaimer" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "globe_status_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"country_id" text NOT NULL,
	"region_name" text DEFAULT '' NOT NULL,
	"status" text NOT NULL,
	"note" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"review_by" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"linked_items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "globe_settings" ADD CONSTRAINT "globe_settings_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "globe_status_entries" ADD CONSTRAINT "globe_status_entries_country_id_locations_id_fk" FOREIGN KEY ("country_id") REFERENCES "public"."locations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "globe_status_entries" ADD CONSTRAINT "globe_status_entries_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "globe_status_entries" ADD CONSTRAINT "globe_status_entries_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "globe_status_country_idx" ON "globe_status_entries" USING btree ("country_id");--> statement-breakpoint
CREATE INDEX "globe_status_review_idx" ON "globe_status_entries" USING btree ("ended_at","review_by");