CREATE TABLE "content_locations" (
	"content_kind" text NOT NULL,
	"content_slug" text NOT NULL,
	"location_id" text NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"confirmed" boolean DEFAULT false NOT NULL,
	"confirmed_by" uuid,
	"confirmed_at" timestamp with time zone,
	CONSTRAINT "content_locations_content_kind_content_slug_location_id_pk" PRIMARY KEY("content_kind","content_slug","location_id")
);
--> statement-breakpoint
CREATE TABLE "locations" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"region" text NOT NULL,
	"country_code" text,
	"country_name" text,
	"lon" double precision NOT NULL,
	"lat" double precision NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "newsroom_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"headline" text NOT NULL,
	"summary" text NOT NULL,
	"location_id" text,
	"topic_slug" text,
	"source_url" text,
	"source_label" text,
	"image_id" uuid,
	"status" text DEFAULT 'draft' NOT NULL,
	"scheduled_at" timestamp with time zone,
	"published_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"pinned_until" timestamp with time zone,
	"breaking_until" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone,
	"created_by" uuid,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "newsroom_posts_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "content_locations" ADD CONSTRAINT "content_locations_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_locations" ADD CONSTRAINT "content_locations_confirmed_by_users_id_fk" FOREIGN KEY ("confirmed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "newsroom_posts" ADD CONSTRAINT "newsroom_posts_location_id_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."locations"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "newsroom_posts" ADD CONSTRAINT "newsroom_posts_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "newsroom_posts" ADD CONSTRAINT "newsroom_posts_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "newsroom_posts" ADD CONSTRAINT "newsroom_posts_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "content_locations_lookup_idx" ON "content_locations" USING btree ("location_id");--> statement-breakpoint
CREATE INDEX "locations_region_idx" ON "locations" USING btree ("region","country_code");--> statement-breakpoint
CREATE INDEX "newsroom_public_idx" ON "newsroom_posts" USING btree ("status","published_at");--> statement-breakpoint
CREATE INDEX "newsroom_location_idx" ON "newsroom_posts" USING btree ("location_id");