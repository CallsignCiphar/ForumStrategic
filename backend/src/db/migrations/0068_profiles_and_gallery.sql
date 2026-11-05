CREATE SEQUENCE "public"."gallery_reference_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "gallery_counter_dedupe" (
	"photo_id" uuid NOT NULL,
	"day" date NOT NULL,
	"event" text NOT NULL,
	"visitor_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gallery_counter_dedupe_photo_id_day_event_visitor_hash_pk" PRIMARY KEY("photo_id","day","event","visitor_hash")
);
--> statement-breakpoint
CREATE TABLE "gallery_file_garbage" (
	"storage_key" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gallery_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"photo_id" uuid NOT NULL,
	"variant" text NOT NULL,
	"format" text NOT NULL,
	"storage_key" text NOT NULL,
	"is_public" boolean DEFAULT false NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"bytes" integer NOT NULL,
	"sha256" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gallery_files_storage_key_unique" UNIQUE("storage_key"),
	CONSTRAINT "gallery_original_private_check" CHECK ("gallery_files"."variant"<>'original' or "gallery_files"."is_public"=false),
	CONSTRAINT "gallery_file_variant_check" CHECK ("gallery_files"."variant" in ('original','display_2048','thumb_1200','thumb_800','thumb_400'))
);
--> statement-breakpoint
CREATE TABLE "gallery_monthly_quota" (
	"user_id" uuid NOT NULL,
	"month" text NOT NULL,
	"used" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gallery_monthly_quota_user_id_month_pk" PRIMARY KEY("user_id","month"),
	CONSTRAINT "gallery_quota_month_check" CHECK ("gallery_monthly_quota"."month" ~ '^[0-9]{4}-[0-9]{2}$'),
	CONSTRAINT "gallery_quota_used_check" CHECK ("gallery_monthly_quota"."used">=0)
);
--> statement-breakpoint
CREATE TABLE "gallery_photos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"reference" text DEFAULT 'GAL-' || to_char(now() at time zone 'Asia/Karachi','YYYY') || '-' || lpad(nextval('gallery_reference_seq')::text,5,'0') NOT NULL,
	"owner_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"caption" text DEFAULT '' NOT NULL,
	"location" text DEFAULT '' NOT NULL,
	"taken_on" date,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"alt" text NOT NULL,
	"meta_title" text DEFAULT '' NOT NULL,
	"meta_description" text DEFAULT '' NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"original_bytes" integer NOT NULL,
	"sha256" text NOT NULL,
	"perceptual_hash" text NOT NULL,
	"camera" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"declarations" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"submission_context" jsonb,
	"submitted_at" timestamp with time zone,
	"decided_at" timestamp with time zone,
	"decided_by" uuid,
	"approved_version" integer,
	"published_at" timestamp with time zone,
	"credit_name" text,
	"last_note" text DEFAULT '' NOT NULL,
	"publish_attempts" integer DEFAULT 0 NOT NULL,
	"next_publish_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_error" text,
	"deactivated_at" timestamp with time zone,
	"deactivated_by" uuid,
	"deleted_at" timestamp with time zone,
	"deleted_by" uuid,
	"allow_download" boolean DEFAULT true NOT NULL,
	"views" bigint DEFAULT 0 NOT NULL,
	"downloads" bigint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "gallery_photos_reference_unique" UNIQUE("reference"),
	CONSTRAINT "gallery_photos_slug_unique" UNIQUE("slug"),
	CONSTRAINT "gallery_photo_status_check" CHECK ("gallery_photos"."status" in ('draft','pending_review','changes_requested','approved','published','pending_reactivation','rejected','withdrawn','unpublished','removed_ban')),
	CONSTRAINT "gallery_photo_size_check" CHECK ("gallery_photos"."original_bytes">0 and "gallery_photos"."original_bytes"<=10485760 and "gallery_photos"."width">0 and "gallery_photos"."height">0)
);
--> statement-breakpoint
CREATE TABLE "gallery_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"photo_id" uuid NOT NULL,
	"actor_id" uuid,
	"action" text NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"reason_code" text,
	"version" integer NOT NULL,
	"changes" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gallery_stats_daily" (
	"photo_id" uuid NOT NULL,
	"day" date NOT NULL,
	"views" integer DEFAULT 0 NOT NULL,
	"downloads" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "gallery_stats_daily_photo_id_day_pk" PRIMARY KEY("photo_id","day")
);
--> statement-breakpoint
ALTER TABLE "contributor_applications" ADD COLUMN "application_model" text DEFAULT 'legacy' NOT NULL;--> statement-breakpoint
ALTER TABLE "platform_settings" ADD COLUMN "locked" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "cover_photo_id" uuid;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "honorific" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "affiliation_type" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "full_bio" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "show_email" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "social_links" jsonb;--> statement-breakpoint
ALTER TABLE "gallery_counter_dedupe" ADD CONSTRAINT "gallery_counter_dedupe_photo_id_gallery_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."gallery_photos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gallery_files" ADD CONSTRAINT "gallery_files_photo_id_gallery_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."gallery_photos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gallery_monthly_quota" ADD CONSTRAINT "gallery_monthly_quota_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gallery_photos" ADD CONSTRAINT "gallery_photos_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gallery_photos" ADD CONSTRAINT "gallery_photos_category_id_taxonomy_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."taxonomy_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gallery_photos" ADD CONSTRAINT "gallery_photos_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gallery_photos" ADD CONSTRAINT "gallery_photos_deactivated_by_users_id_fk" FOREIGN KEY ("deactivated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gallery_photos" ADD CONSTRAINT "gallery_photos_deleted_by_users_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gallery_reviews" ADD CONSTRAINT "gallery_reviews_photo_id_gallery_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."gallery_photos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gallery_reviews" ADD CONSTRAINT "gallery_reviews_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gallery_stats_daily" ADD CONSTRAINT "gallery_stats_daily_photo_id_gallery_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."gallery_photos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "gallery_counter_expiry_idx" ON "gallery_counter_dedupe" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "gallery_file_variant_idx" ON "gallery_files" USING btree ("photo_id","variant","format");--> statement-breakpoint
CREATE INDEX "gallery_public_list_idx" ON "gallery_photos" USING btree ("status","active","published_at","id");--> statement-breakpoint
CREATE INDEX "gallery_owner_list_idx" ON "gallery_photos" USING btree ("owner_id","created_at","id");--> statement-breakpoint
CREATE INDEX "gallery_category_list_idx" ON "gallery_photos" USING btree ("category_id","status","published_at");--> statement-breakpoint
CREATE UNIQUE INDEX "gallery_live_owner_hash_idx" ON "gallery_photos" USING btree ("owner_id","sha256") WHERE "gallery_photos"."status" not in ('withdrawn','rejected') and "gallery_photos"."deleted_at" is null;--> statement-breakpoint
CREATE INDEX "gallery_reviews_photo_idx" ON "gallery_reviews" USING btree ("photo_id","created_at","id");--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_cover_photo_id_profile_photos_id_fk" FOREIGN KEY ("cover_photo_id") REFERENCES "public"."profile_photos"("id") ON DELETE set null ON UPDATE no action;