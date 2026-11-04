ALTER TABLE "review_assignments" ADD COLUMN "slot" text;--> statement-breakpoint
ALTER TABLE "submissions" ADD COLUMN "review_model" text DEFAULT 'legacy_double_blind' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "review_active_slot_uniq" ON "review_assignments" USING btree ("submission_id","version","slot") WHERE slot IS NOT NULL AND status NOT IN ('declined','cancelled');
--> statement-breakpoint
-- Existing manuscripts are deliberately NOT converted to the new review model.
ALTER TABLE submissions ADD CONSTRAINT submissions_review_model_check CHECK (review_model IN ('legacy_double_blind','academic_psf'));
--> statement-breakpoint
ALTER TABLE review_assignments ADD CONSTRAINT review_slot_check CHECK (slot IS NULL OR slot IN ('academic','psf'));
--> statement-breakpoint
INSERT INTO platform_roles(key,name,description,permissions,rank,system) VALUES
 ('academic_reviewer','Reviewer (academic)','Academic reviewer slot for new research submissions',ARRAY['research.review'],1,true),
 ('psf_reviewer','Reviewer (PSF)','PSF reviewer slot for new research submissions',ARRAY['research.review'],1,true)
ON CONFLICT(key) DO NOTHING;
-- The existing0060 platform_settings search trigger already invalidates module changes.
