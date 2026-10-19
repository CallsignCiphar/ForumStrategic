CREATE TABLE "profile_aliases" (
	"slug" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "profile_photos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid,
	"uploaded_by" uuid,
	"file_key" text NOT NULL,
	"mime" text NOT NULL,
	"bytes" integer NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"sha256" text NOT NULL,
	"alt" text NOT NULL,
	"credit" text NOT NULL,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profile_photos_file_key_unique" UNIQUE("file_key")
);
--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "username_changed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "first_name" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "last_name" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "display_name" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "department" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "programme" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "graduation_status" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "graduation_year" integer;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "scholar_url" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "linkedin_url" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "x_url" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "website" text;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "photo_id" uuid;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "public_listing_approved" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "profile_aliases" ADD CONSTRAINT "profile_aliases_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile_photos" ADD CONSTRAINT "profile_photos_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile_photos" ADD CONSTRAINT "profile_photos_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "profile_photos_expiry_idx" ON "profile_photos" USING btree ("expires_at");--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_photo_id_profile_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."profile_photos"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE profiles ADD CONSTRAINT profiles_graduation_status_check CHECK (graduation_status IS NULL OR graduation_status IN ('enrolled','graduated','professional'));
--> statement-breakpoint
ALTER TABLE profile_photos ADD CONSTRAINT profile_photos_safe_file_check CHECK (file_key ~ '^profiles/[a-f0-9-]+\.(jpg|png|webp)$' AND bytes > 0 AND bytes <= 2097152 AND width >= 200 AND height >= 200 AND width = height);
