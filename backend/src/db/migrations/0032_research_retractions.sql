ALTER TABLE "posts" ADD COLUMN "retraction" jsonb;--> statement-breakpoint
CREATE FUNCTION protect_research_retraction_notice() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.retraction IS NOT NULL AND NEW.retraction IS DISTINCT FROM OLD.retraction THEN
    RAISE EXCEPTION 'Research retraction notices are permanent' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER posts_retraction_notice_immutable BEFORE UPDATE ON posts
FOR EACH ROW EXECUTE FUNCTION protect_research_retraction_notice();
