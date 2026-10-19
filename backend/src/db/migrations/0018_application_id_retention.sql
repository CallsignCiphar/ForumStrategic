ALTER TABLE "private_files" ADD COLUMN "delete_after" timestamp with time zone;--> statement-breakpoint
CREATE INDEX "private_files_retention_idx" ON "private_files" USING btree ("delete_after");