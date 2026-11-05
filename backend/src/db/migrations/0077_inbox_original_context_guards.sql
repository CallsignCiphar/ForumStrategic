-- Preserve original correspondence and consent. Retention may only clear network context.
CREATE OR REPLACE FUNCTION psf_inbox_original_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF ROW(NEW.id,NEW.number,NEW.source,NEW.page_url,NEW.name,NEW.email,NEW.subject,NEW.fields,NEW.attachment_id,NEW.country,NEW.ip_hash,NEW.email_hash,NEW.request_id,NEW.request_hash,NEW.privacy_version,NEW.terms_version,NEW.created_at)
 IS DISTINCT FROM ROW(OLD.id,OLD.number,OLD.source,OLD.page_url,OLD.name,OLD.email,OLD.subject,OLD.fields,OLD.attachment_id,OLD.country,OLD.ip_hash,OLD.email_hash,OLD.request_id,OLD.request_hash,OLD.privacy_version,OLD.terms_version,OLD.created_at)
 THEN RAISE EXCEPTION 'The original enquiry cannot be changed'; END IF;
 IF (NEW.ip IS DISTINCT FROM OLD.ip AND NEW.ip IS NOT NULL)
 OR (NEW.region IS DISTINCT FROM OLD.region AND NEW.region IS NOT NULL)
 OR (NEW.city IS DISTINCT FROM OLD.city AND NEW.city IS NOT NULL)
 THEN RAISE EXCEPTION 'Enquiry network context may only be redacted'; END IF;
 RETURN NEW;
END; $$;
