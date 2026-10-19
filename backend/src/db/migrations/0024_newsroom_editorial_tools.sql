ALTER TABLE "media" ADD COLUMN "purpose" text DEFAULT 'content' NOT NULL;--> statement-breakpoint
ALTER TABLE "newsroom_posts" ADD COLUMN "summary_doc" jsonb;--> statement-breakpoint
ALTER TABLE "newsroom_posts" ADD COLUMN "pinned_at" timestamp with time zone;