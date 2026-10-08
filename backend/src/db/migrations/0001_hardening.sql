-- Audit log is append-only for the application role.
REVOKE UPDATE, DELETE, TRUNCATE ON "audit_log" FROM psf_app;
--> statement-breakpoint
-- Human-friendly submission codes (S-1043, S-1044, ...).
CREATE SEQUENCE IF NOT EXISTS submission_code_seq START 1043;
--> statement-breakpoint
GRANT USAGE, SELECT ON SEQUENCE submission_code_seq TO psf_app;
--> statement-breakpoint
ALTER TABLE "submissions" ALTER COLUMN "code" SET DEFAULT ('S-' || nextval('submission_code_seq'));
--> statement-breakpoint
-- Fast case-insensitive search over posts.
CREATE INDEX IF NOT EXISTS posts_title_trgm ON "posts" USING gin ("title" gin_trgm_ops);
--> statement-breakpoint
-- Guard rails the app cannot bypass.
ALTER TABLE "users" ADD CONSTRAINT users_email_shape CHECK (position('@' in email) > 1 AND length(email) <= 254);
--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT posts_source_chk CHECK (source IN ('archive', 'studio'));
