CREATE TABLE "taxonomy_tag_aliases" (
	"key" text PRIMARY KEY NOT NULL,
	"tag_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "taxonomy_tags" (
	"id" uuid PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"merged_into_id" uuid,
	"deleted_at" timestamp with time zone,
	"created_by" uuid,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "taxonomy_tags_key_unique" UNIQUE("key")
);
--> statement-breakpoint
ALTER TABLE "taxonomy_tag_aliases" ADD CONSTRAINT "taxonomy_tag_aliases_tag_id_taxonomy_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."taxonomy_tags"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "taxonomy_tags" ADD CONSTRAINT "taxonomy_tags_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "taxonomy_tags" ADD CONSTRAINT "taxonomy_tags_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Research collections named in the approved FRD. Artwork is required before activation.
INSERT INTO taxonomy_categories(id,kind,name,slug,description,active,sort_order)
VALUES
 ('7f4c77c7-a6a6-5f91-891e-257d06d80a01','research_category','Research Papers','research-papers','Original evidence, a clear method and a contribution to the literature.',false,0),
 ('7f4c77c7-a6a6-5f91-891e-257d06d80a02','research_category','Policy Briefs','policy-briefs','Focused analysis with evidence-based recommendations for decision-makers.',false,1),
 ('7f4c77c7-a6a6-5f91-891e-257d06d80a03','research_category','Emerging Scholars','emerging-scholars','Research from students and early-career scholars, held to the same review standards.',false,2)
ON CONFLICT DO NOTHING;
--> statement-breakpoint
INSERT INTO taxonomy_aliases(path,category_id)
SELECT '/research/category/'||slug,id FROM taxonomy_categories WHERE id IN
 ('7f4c77c7-a6a6-5f91-891e-257d06d80a01','7f4c77c7-a6a6-5f91-891e-257d06d80a02','7f4c77c7-a6a6-5f91-891e-257d06d80a03')
ON CONFLICT DO NOTHING;
