ALTER TABLE "sessions" ADD COLUMN "browser_key_hash" text;--> statement-breakpoint
CREATE INDEX "sessions_browser_notice_idx" ON "sessions" USING btree ("user_id","browser_key_hash","created_at");