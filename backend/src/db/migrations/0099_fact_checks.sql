CREATE TABLE "fact_checks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"verdict" text DEFAULT 'False' NOT NULL,
	"topic_slug" text,
	"myth_text" text DEFAULT '' NOT NULL,
	"truth_text" text DEFAULT '' NOT NULL,
	"myth_image_id" uuid,
	"truth_image_id" uuid,
	"myth_stamp" jsonb,
	"truth_stamp" jsonb,
	"myth_source_label" text,
	"myth_source_url" text,
	"truth_source_label" text,
	"truth_source_url" text,
	"spread_on" text,
	"first_seen" text,
	"related_path" text,
	"byline" text DEFAULT 'PSF Desk' NOT NULL,
	"seo_title" text,
	"seo_description" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"published_at" timestamp with time zone,
	"version" integer DEFAULT 1 NOT NULL,
	"deleted_at" timestamp with time zone,
	"created_by" uuid,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "fact_checks_slug_unique" UNIQUE("slug"),
	CONSTRAINT "fact_checks_status_check" CHECK ("fact_checks"."status" in ('draft','published','unpublished','deleted')),
	CONSTRAINT "fact_checks_verdict_check" CHECK ("fact_checks"."verdict" in ('False','Misleading','Partly true','Missing context'))
);
--> statement-breakpoint
ALTER TABLE "fact_checks" ADD CONSTRAINT "fact_checks_myth_image_id_media_id_fk" FOREIGN KEY ("myth_image_id") REFERENCES "public"."media"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fact_checks" ADD CONSTRAINT "fact_checks_truth_image_id_media_id_fk" FOREIGN KEY ("truth_image_id") REFERENCES "public"."media"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fact_checks" ADD CONSTRAINT "fact_checks_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fact_checks" ADD CONSTRAINT "fact_checks_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fact_checks_public_idx" ON "fact_checks" USING btree ("status","published_at");
--> statement-breakpoint
UPDATE platform_roles SET permissions=ARRAY(SELECT DISTINCT p FROM unnest(permissions || ARRAY['factchecks.manage','factchecks.delete']) p ORDER BY p),version=version+1,updated_at=now() WHERE system=true AND key IN ('admin','super_admin') AND NOT permissions @> ARRAY['factchecks.manage','factchecks.delete'];
