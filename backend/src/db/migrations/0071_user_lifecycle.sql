ALTER TABLE "users" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "deleted_by" uuid;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "deletion_reason" text;--> statement-breakpoint
CREATE INDEX "users_deleted_at_idx" ON "users" USING btree ("deleted_at") WHERE "users"."deleted_at" is not null;
--> statement-breakpoint
-- Extend reserved administrator definitions only; existing grants and all contributor roles are retained.
UPDATE platform_roles SET permissions=array_append(permissions,'users.delete'),version=version+1,updated_at=now()
WHERE key IN ('admin','super_admin') AND NOT ('users.delete'=ANY(permissions));
