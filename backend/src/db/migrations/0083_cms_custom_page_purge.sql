-- Owner-approved 4 November 2026. Only custom CMS pages already in Deleted.
-- Ordinary revision and audit mutation privileges are intentionally unchanged.
CREATE FUNCTION public.psf_purge_custom_page(p_key text, p_version integer)
RETURNS TABLE(revisions_deleted bigint, media_refs_deleted bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  page public.site_pages%ROWTYPE;
BEGIN
  IF p_key IS NULL OR length(p_key) > 80 OR
     length(regexp_replace(p_key, '^custom-(policy|sections)--', '')) > 55 OR
     p_key !~ '^custom-(policy|sections)--[a-z][a-z0-9]*(-[a-z0-9]+)*$' THEN
    RAISE EXCEPTION 'Only custom CMS pages may be purged' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO page FROM public.site_pages WHERE key = p_key FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Custom page not found' USING ERRCODE = 'P0002';
  END IF;
  IF p_version IS NULL OR page.version <> p_version OR page.is_active OR
     page.deleted_at IS NULL OR page.purged_at IS NOT NULL THEN
    RAISE EXCEPTION 'Page must be current, inactive, deleted and unpurged' USING ERRCODE = '55000';
  END IF;
  DELETE FROM public.site_page_media WHERE page_key = p_key;
  GET DIAGNOSTICS media_refs_deleted = ROW_COUNT;
  DELETE FROM public.site_page_revisions WHERE page_key = p_key;
  GET DIAGNOSTICS revisions_deleted = ROW_COUNT;
  UPDATE public.site_pages
    SET draft = NULL, published = NULL, published_at = NULL, published_by = NULL,
        is_active = false, deleted_from_active = NULL, purged_at = now(),
        version = page.version + 1, updated_at = now()
    WHERE key = p_key;
  -- Keep the key/URL tombstone. Media bytes, other pages, cards/articles/audit are untouched.
  RETURN NEXT;
END;
$function$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.psf_purge_custom_page(text, integer) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.psf_purge_custom_page(text, integer) TO psf_app;
