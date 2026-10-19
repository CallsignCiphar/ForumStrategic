CREATE TABLE "workspace_views" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"module" text NOT NULL,
	"name" "citext" NOT NULL,
	"config" jsonb NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "workspace_views" ADD CONSTRAINT "workspace_views_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "workspace_view_owner_name_idx" ON "workspace_views" USING btree ("user_id","module","name");--> statement-breakpoint
CREATE INDEX "workspace_view_owner_idx" ON "workspace_views" USING btree ("user_id");