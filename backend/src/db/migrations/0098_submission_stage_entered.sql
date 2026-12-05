ALTER TABLE "submissions" ADD COLUMN "stage_entered_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
UPDATE "submissions" s SET "stage_entered_at" = coalesce(
  (SELECT max(e.created_at) FROM "submission_events" e WHERE e.submission_id = s.id AND e.kind IN
    ('submitted','resubmitted','withdrawn','desk_rejected','rejected','sent_to_review','revisions_requested','returned_formatting','minor_edits','reviews_completed','recommended','approved','returned_to_editor','published','scheduled','schedule_cancelled','republished','unpublished','retracted','content_deleted','content_restored')),
  s.submitted_at, s.created_at);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION psf_submission_stage_entered() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.stage_entered_at := now();
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER submissions_stage_entered BEFORE UPDATE OF status ON "submissions" FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status) EXECUTE FUNCTION psf_submission_stage_entered();
