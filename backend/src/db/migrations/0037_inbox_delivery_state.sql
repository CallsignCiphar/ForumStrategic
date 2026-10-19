ALTER TABLE "inbox_entries" ADD COLUMN "delivery_state" text;--> statement-breakpoint
ALTER TABLE "inbox_entries" ADD COLUMN "thread_version" integer;--> statement-breakpoint
ALTER TABLE "inbox_threads" ADD COLUMN "acknowledgement_state" text DEFAULT 'not_configured' NOT NULL;--> statement-breakpoint
ALTER TABLE inbox_entries ADD CONSTRAINT inbox_delivery_state_check CHECK (delivery_state IS NULL OR delivery_state IN ('queued','sent','failed','suppressed'));
ALTER TABLE inbox_threads ADD CONSTRAINT inbox_ack_state_check CHECK (acknowledgement_state IN ('not_configured','queued','sent','failed','suppressed'));
--> statement-breakpoint
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='psf_app') THEN GRANT UPDATE(delivery_state) ON inbox_entries TO psf_app; END IF; END $$;
