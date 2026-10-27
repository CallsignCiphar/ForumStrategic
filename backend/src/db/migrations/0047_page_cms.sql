CREATE TABLE "site_page_media" (
	"page_key" text NOT NULL,
	"stage" text NOT NULL,
	"media_id" uuid NOT NULL,
	CONSTRAINT "site_page_media_page_key_stage_media_id_pk" PRIMARY KEY("page_key","stage","media_id")
);
--> statement-breakpoint
CREATE TABLE "site_page_revisions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"page_key" text NOT NULL,
	"version" integer NOT NULL,
	"content" jsonb NOT NULL,
	"changed_fields" text[] NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"policy_reviewed" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "site_pages" (
	"key" text PRIMARY KEY NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"draft" jsonb,
	"published" jsonb,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" uuid,
	"published_at" timestamp with time zone,
	"published_by" uuid
);
--> statement-breakpoint
ALTER TABLE "site_page_media" ADD CONSTRAINT "site_page_media_page_key_site_pages_key_fk" FOREIGN KEY ("page_key") REFERENCES "public"."site_pages"("key") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_page_media" ADD CONSTRAINT "site_page_media_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_page_revisions" ADD CONSTRAINT "site_page_revisions_page_key_site_pages_key_fk" FOREIGN KEY ("page_key") REFERENCES "public"."site_pages"("key") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_page_revisions" ADD CONSTRAINT "site_page_revisions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_pages" ADD CONSTRAINT "site_pages_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_pages" ADD CONSTRAINT "site_pages_published_by_users_id_fk" FOREIGN KEY ("published_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "site_page_media_asset_idx" ON "site_page_media" USING btree ("media_id");--> statement-breakpoint
CREATE UNIQUE INDEX "site_page_revision_version_idx" ON "site_page_revisions" USING btree ("page_key","version");
--> statement-breakpoint
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='psf_app') THEN
  REVOKE UPDATE,DELETE ON site_page_revisions FROM psf_app;
 END IF;
END $$;
