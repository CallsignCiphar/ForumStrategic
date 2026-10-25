ALTER TABLE "user_invitations" ADD COLUMN "link_nonce" text;--> statement-breakpoint
ALTER TABLE "user_invitations" ADD COLUMN "request_hash" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "mfa_required_by_admin" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "mfa_recovery_receipt_hash" text;