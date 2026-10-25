CREATE TABLE "publication_share_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid,
	"newsroom_id" uuid,
	"media_id" uuid,
	"media_version" integer,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "publication_share_one_target" CHECK (num_nonnulls("publication_share_images"."post_id","publication_share_images"."newsroom_id")=1),
	CONSTRAINT "publication_share_image_version" CHECK (("publication_share_images"."media_id" is null and "publication_share_images"."media_version" is null) or ("publication_share_images"."media_id" is not null and "publication_share_images"."media_version" is not null and "publication_share_images"."media_version">0)),
	CONSTRAINT "publication_share_positive_version" CHECK ("publication_share_images"."version">0)
);
--> statement-breakpoint
ALTER TABLE "publication_share_images" ADD CONSTRAINT "publication_share_images_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publication_share_images" ADD CONSTRAINT "publication_share_images_newsroom_id_newsroom_posts_id_fk" FOREIGN KEY ("newsroom_id") REFERENCES "public"."newsroom_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publication_share_images" ADD CONSTRAINT "publication_share_images_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "publication_share_images" ADD CONSTRAINT "publication_share_images_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "publication_share_post_idx" ON "publication_share_images" USING btree ("post_id");--> statement-breakpoint
CREATE UNIQUE INDEX "publication_share_newsroom_idx" ON "publication_share_images" USING btree ("newsroom_id");