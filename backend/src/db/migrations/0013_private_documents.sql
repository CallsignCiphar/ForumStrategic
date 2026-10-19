CREATE TABLE "private_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"uploaded_by" uuid,
	"purpose" text NOT NULL,
	"original_name" text NOT NULL,
	"mime" text NOT NULL,
	"bytes" integer NOT NULL,
	"source_key" text NOT NULL,
	"storage_key" text,
	"sha256" text NOT NULL,
	"status" text DEFAULT 'processing' NOT NULL,
	"scan_attempts" integer DEFAULT 0 NOT NULL,
	"next_scan_at" timestamp with time zone DEFAULT now() NOT NULL,
	"scan_lease_until" timestamp with time zone,
	"rejection_reason" text,
	"page_count" integer,
	"author_metadata_warning" boolean DEFAULT false NOT NULL,
	"scanned_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "private_files_source_key_unique" UNIQUE("source_key")
);
--> statement-breakpoint
ALTER TABLE "review_assignments" ADD COLUMN "annotated_file_id" uuid;--> statement-breakpoint
ALTER TABLE "private_files" ADD CONSTRAINT "private_files_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "private_files_owner_idx" ON "private_files" USING btree ("uploaded_by");--> statement-breakpoint
CREATE INDEX "private_files_scan_idx" ON "private_files" USING btree ("status","next_scan_at");