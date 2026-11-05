-- Replaces the earlier manual square-only constraint inside this transaction.
ALTER TABLE profile_photos DROP CONSTRAINT profile_photos_safe_file_check;
--> statement-breakpoint
ALTER TABLE "profile_photos" ADD COLUMN "kind" text DEFAULT 'profile' NOT NULL;--> statement-breakpoint
ALTER TABLE "profile_photos" ADD CONSTRAINT "profile_photos_safe_file_check" CHECK ("profile_photos"."file_key" ~ '^profiles/[a-f0-9-]+\.(jpg|png|webp)$' and "profile_photos"."bytes">0 and (("profile_photos"."kind"='profile' and "profile_photos"."bytes"<=2097152 and "profile_photos"."width">=200 and "profile_photos"."height">=200 and "profile_photos"."width"="profile_photos"."height") or ("profile_photos"."kind"='profile-cover' and "profile_photos"."bytes"<=5242880 and "profile_photos"."width"=1600 and "profile_photos"."height"=400)));
