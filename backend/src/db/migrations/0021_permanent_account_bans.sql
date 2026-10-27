ALTER TYPE "public"."post_status" ADD VALUE 'removed_ban';--> statement-breakpoint
ALTER TYPE "public"."submission_status" ADD VALUE 'removed_ban';--> statement-breakpoint
CREATE TABLE "post_authors" (
	"post_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"publication_version" integer,
	"user_id" uuid,
	"email_hash" text,
	"removed_at" timestamp with time zone,
	"removed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "post_authors_post_id_position_pk" PRIMARY KEY("post_id","position")
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "ban_removed_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "post_authors" ADD CONSTRAINT "post_authors_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_authors" ADD CONSTRAINT "post_authors_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_authors" ADD CONSTRAINT "post_authors_removed_by_users_id_fk" FOREIGN KEY ("removed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "post_authors_user_idx" ON "post_authors" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "post_authors_email_idx" ON "post_authors" USING btree ("email_hash");