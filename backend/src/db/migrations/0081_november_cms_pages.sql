ALTER TABLE "site_pages" ADD COLUMN "is_active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "site_pages" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "site_pages" ADD COLUMN "deleted_by" uuid;--> statement-breakpoint
ALTER TABLE "site_pages" ADD COLUMN "deleted_from_active" boolean;--> statement-breakpoint
ALTER TABLE "site_pages" ADD COLUMN "purged_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "site_pages" ADD CONSTRAINT "site_pages_deleted_by_users_id_fk" FOREIGN KEY ("deleted_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "custom_page_path_idx" ON "site_pages" (regexp_replace("key", '^custom-(policy|sections)..', '')) WHERE "key" ~ '^custom-';--> statement-breakpoint
ALTER TABLE "site_pages" ADD CONSTRAINT "custom_page_lifecycle_ck" CHECK (("site_pages"."deleted_at" is null or "site_pages"."is_active"=false) and ("site_pages"."purged_at" is null or ("site_pages"."deleted_at" is not null and "site_pages"."draft" is null and "site_pages"."published" is null)));
