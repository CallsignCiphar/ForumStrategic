CREATE TABLE "public_search_documents" (
	"key" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"slug" text NOT NULL,
	"content_id" uuid,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"meta" text NOT NULL,
	"body" text NOT NULL,
	"topic" text DEFAULT '' NOT NULL,
	"subtopic" text DEFAULT '' NOT NULL,
	"label" text DEFAULT '' NOT NULL,
	"category_id" uuid,
	"category_parent_id" uuid,
	"published_at" timestamp with time zone,
	"authors" text[] DEFAULT '{}'::text[] NOT NULL,
	"institutions" text[] DEFAULT '{}'::text[] NOT NULL,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"countries" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"payload" jsonb NOT NULL,
	"vector" "tsvector" GENERATED ALWAYS AS (setweight(to_tsvector('english'::regconfig, title),'A') || setweight(to_tsvector('english'::regconfig, summary),'B') || setweight(to_tsvector('english'::regconfig, meta),'C') || setweight(to_tsvector('english'::regconfig, body),'D')) STORED,
	CONSTRAINT "public_search_kind_check" CHECK ("public_search_documents"."kind" in ('article','report','research','newsroom','author','topic'))
);
--> statement-breakpoint
CREATE TABLE "public_search_state" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"source_revision" bigint DEFAULT 0 NOT NULL,
	"indexed_revision" bigint DEFAULT -1 NOT NULL,
	"indexed_at" timestamp with time zone,
	"refresh_after" timestamp with time zone,
	CONSTRAINT "public_search_singleton" CHECK ("public_search_state"."id"=1)
);
--> statement-breakpoint
CREATE TABLE "public_search_terms" (
	"term" text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE INDEX "public_search_vector_idx" ON "public_search_documents" USING gin ("vector");--> statement-breakpoint
CREATE INDEX "public_search_kind_date_idx" ON "public_search_documents" USING btree ("kind","published_at","key");--> statement-breakpoint
CREATE INDEX "public_search_content_idx" ON "public_search_documents" USING btree ("content_id");--> statement-breakpoint
CREATE INDEX "public_search_topic_idx" ON "public_search_documents" USING btree ("topic","subtopic");--> statement-breakpoint
CREATE INDEX "public_search_terms_trgm_idx" ON "public_search_terms" USING gin ("term" gin_trgm_ops);
--> statement-breakpoint
INSERT INTO public_search_state(id) VALUES(1);
--> statement-breakpoint
CREATE FUNCTION public_search_changed() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 UPDATE public_search_state SET source_revision=source_revision+1 WHERE id=1;
 RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER public_search_changed AFTER INSERT OR UPDATE OR DELETE ON posts FOR EACH STATEMENT EXECUTE FUNCTION public_search_changed();
--> statement-breakpoint
CREATE TRIGGER public_search_changed AFTER INSERT OR UPDATE OR DELETE ON submissions FOR EACH STATEMENT EXECUTE FUNCTION public_search_changed();
--> statement-breakpoint
CREATE TRIGGER public_search_changed AFTER INSERT OR UPDATE OR DELETE ON newsroom_posts FOR EACH STATEMENT EXECUTE FUNCTION public_search_changed();
--> statement-breakpoint
CREATE TRIGGER public_search_changed AFTER INSERT OR UPDATE OR DELETE ON content_locations FOR EACH STATEMENT EXECUTE FUNCTION public_search_changed();
--> statement-breakpoint
CREATE TRIGGER public_search_changed AFTER INSERT OR UPDATE OR DELETE ON locations FOR EACH STATEMENT EXECUTE FUNCTION public_search_changed();
--> statement-breakpoint
CREATE TRIGGER public_search_changed AFTER INSERT OR UPDATE OR DELETE ON post_authors FOR EACH STATEMENT EXECUTE FUNCTION public_search_changed();
--> statement-breakpoint
CREATE TRIGGER public_search_changed AFTER INSERT OR UPDATE OR DELETE ON profiles FOR EACH STATEMENT EXECUTE FUNCTION public_search_changed();
--> statement-breakpoint
CREATE TRIGGER public_search_changed AFTER INSERT OR UPDATE OR DELETE ON profile_aliases FOR EACH STATEMENT EXECUTE FUNCTION public_search_changed();
--> statement-breakpoint
CREATE TRIGGER public_search_changed AFTER INSERT OR UPDATE OR DELETE ON profile_photos FOR EACH STATEMENT EXECUTE FUNCTION public_search_changed();
--> statement-breakpoint
CREATE TRIGGER public_search_changed AFTER INSERT OR UPDATE OR DELETE ON users FOR EACH STATEMENT EXECUTE FUNCTION public_search_changed();
--> statement-breakpoint
CREATE TRIGGER public_search_changed AFTER INSERT OR UPDATE OR DELETE ON platform_roles FOR EACH STATEMENT EXECUTE FUNCTION public_search_changed();
--> statement-breakpoint
CREATE TRIGGER public_search_changed AFTER INSERT OR UPDATE OR DELETE ON platform_role_grants FOR EACH STATEMENT EXECUTE FUNCTION public_search_changed();
--> statement-breakpoint
CREATE TRIGGER public_search_changed AFTER INSERT OR UPDATE OR DELETE ON user_roles FOR EACH STATEMENT EXECUTE FUNCTION public_search_changed();
--> statement-breakpoint
CREATE TRIGGER public_search_changed AFTER INSERT OR UPDATE OR DELETE ON platform_settings FOR EACH STATEMENT EXECUTE FUNCTION public_search_changed();
--> statement-breakpoint
CREATE TRIGGER public_search_changed AFTER INSERT OR UPDATE OR DELETE ON taxonomy_categories FOR EACH STATEMENT EXECUTE FUNCTION public_search_changed();
--> statement-breakpoint
CREATE TRIGGER public_search_changed AFTER INSERT OR UPDATE OR DELETE ON taxonomy_aliases FOR EACH STATEMENT EXECUTE FUNCTION public_search_changed();
--> statement-breakpoint
CREATE TRIGGER public_search_changed AFTER INSERT OR UPDATE OR DELETE ON taxonomy_tags FOR EACH STATEMENT EXECUTE FUNCTION public_search_changed();
--> statement-breakpoint
CREATE TRIGGER public_search_changed AFTER INSERT OR UPDATE OR DELETE ON taxonomy_tag_aliases FOR EACH STATEMENT EXECUTE FUNCTION public_search_changed();
--> statement-breakpoint
CREATE TRIGGER public_search_changed AFTER INSERT OR UPDATE OR DELETE ON media FOR EACH STATEMENT EXECUTE FUNCTION public_search_changed();
--> statement-breakpoint
CREATE TRIGGER public_search_changed AFTER INSERT OR UPDATE OR DELETE ON media_versions FOR EACH STATEMENT EXECUTE FUNCTION public_search_changed();
