CREATE TABLE "ad_campaigns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sequence" bigserial NOT NULL,
	"number" text NOT NULL,
	"brand" text NOT NULL,
	"name" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"contact_name" text DEFAULT '' NOT NULL,
	"contact_email" text DEFAULT '' NOT NULL,
	"enquiry_id" uuid,
	"state" text DEFAULT 'draft' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"request_hash" text NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ad_campaigns_number_unique" UNIQUE("number")
);
--> statement-breakpoint
CREATE TABLE "ad_creatives" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slot_key" text NOT NULL,
	"variant" text NOT NULL,
	"storage_key" text NOT NULL,
	"original_name" text NOT NULL,
	"mime" text NOT NULL,
	"bytes" integer NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"frames" integer DEFAULT 1 NOT NULL,
	"duration_ms" integer DEFAULT 0 NOT NULL,
	"sha256" text NOT NULL,
	"uploaded_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ad_creatives_storage_key_unique" UNIQUE("storage_key")
);
--> statement-breakpoint
CREATE TABLE "ad_placement_slides" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"placement_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"desktop_id" uuid NOT NULL,
	"mobile_id" uuid,
	"alt" text NOT NULL,
	"url" text DEFAULT '' NOT NULL,
	"new_tab" boolean DEFAULT true NOT NULL,
	"removed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ad_placements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"campaign_id" uuid NOT NULL,
	"slot_key" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"removed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ad_campaigns" ADD CONSTRAINT "ad_campaigns_enquiry_id_inbox_threads_id_fk" FOREIGN KEY ("enquiry_id") REFERENCES "public"."inbox_threads"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_campaigns" ADD CONSTRAINT "ad_campaigns_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_campaigns" ADD CONSTRAINT "ad_campaigns_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_creatives" ADD CONSTRAINT "ad_creatives_slot_key_ad_slots_key_fk" FOREIGN KEY ("slot_key") REFERENCES "public"."ad_slots"("key") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_creatives" ADD CONSTRAINT "ad_creatives_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_placement_slides" ADD CONSTRAINT "ad_placement_slides_placement_id_ad_placements_id_fk" FOREIGN KEY ("placement_id") REFERENCES "public"."ad_placements"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_placement_slides" ADD CONSTRAINT "ad_placement_slides_desktop_id_ad_creatives_id_fk" FOREIGN KEY ("desktop_id") REFERENCES "public"."ad_creatives"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_placement_slides" ADD CONSTRAINT "ad_placement_slides_mobile_id_ad_creatives_id_fk" FOREIGN KEY ("mobile_id") REFERENCES "public"."ad_creatives"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_placements" ADD CONSTRAINT "ad_placements_campaign_id_ad_campaigns_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."ad_campaigns"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ad_placements" ADD CONSTRAINT "ad_placements_slot_key_ad_slots_key_fk" FOREIGN KEY ("slot_key") REFERENCES "public"."ad_slots"("key") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ad_campaign_state_idx" ON "ad_campaigns" USING btree ("state","created_at");--> statement-breakpoint
CREATE INDEX "ad_campaign_enquiry_idx" ON "ad_campaigns" USING btree ("enquiry_id");--> statement-breakpoint
CREATE INDEX "ad_creative_owner_idx" ON "ad_creatives" USING btree ("uploaded_by","created_at");--> statement-breakpoint
CREATE INDEX "ad_slide_placement_idx" ON "ad_placement_slides" USING btree ("placement_id","position");--> statement-breakpoint
CREATE INDEX "ad_placement_slot_window_idx" ON "ad_placements" USING btree ("slot_key","starts_at","ends_at");--> statement-breakpoint
CREATE INDEX "ad_placement_campaign_idx" ON "ad_placements" USING btree ("campaign_id");--> statement-breakpoint
ALTER TABLE ad_campaigns ADD CONSTRAINT ad_campaign_state_check CHECK (state IN ('draft','active','paused','archived'));
ALTER TABLE ad_campaigns ADD CONSTRAINT ad_campaign_version_check CHECK (version>0);
ALTER TABLE ad_placements ADD CONSTRAINT ad_placement_window_check CHECK (ends_at>starts_at);
ALTER TABLE ad_creatives ADD CONSTRAINT ad_creative_variant_check CHECK (variant IN ('desktop','mobile'));
ALTER TABLE ad_creatives ADD CONSTRAINT ad_creative_size_check CHECK (bytes>0 AND width>0 AND height>0 AND frames>0 AND duration_ms>=0);
ALTER TABLE ad_placement_slides ADD CONSTRAINT ad_slide_position_check CHECK (position BETWEEN 1 AND 5);
CREATE UNIQUE INDEX ad_slide_live_position_idx ON ad_placement_slides(placement_id,position) WHERE removed_at IS NULL;
