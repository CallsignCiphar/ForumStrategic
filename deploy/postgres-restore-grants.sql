-- Run in the restored PSF database as postgres, after pg_restore --role=psf_owner.
-- Existing psf_owner and psf_app roles are required. Coolify omits owners and ACLs.
-- Do not run this against an unrelated database or change an applied migration.
BEGIN;
DO $$
BEGIN
  EXECUTE format('ALTER DATABASE %I OWNER TO psf_owner', current_database());
END
$$;
ALTER SCHEMA public OWNER TO psf_owner;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO psf_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO psf_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO psf_app;
REVOKE UPDATE, DELETE, TRUNCATE ON public.audit_log FROM psf_app;
-- Preserve the restrictions installed by migrations that exist in this backup.
-- Older backups can predate these tables.
DO $$
BEGIN
  IF to_regclass('public.application_info_requests') IS NOT NULL THEN
    REVOKE DELETE, TRUNCATE ON public.application_info_requests FROM psf_app;
  END IF;
  IF to_regclass('public.inbox_threads') IS NOT NULL THEN
    REVOKE DELETE ON public.inbox_threads FROM psf_app;
  END IF;
  IF to_regclass('public.inbox_entries') IS NOT NULL THEN
    REVOKE UPDATE, DELETE ON public.inbox_entries FROM psf_app;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns
             WHERE table_schema='public' AND table_name='inbox_entries'
               AND column_name='delivery_state') THEN
    GRANT UPDATE(delivery_state) ON public.inbox_entries TO psf_app;
  END IF;
  IF to_regclass('public.site_page_revisions') IS NOT NULL THEN
    REVOKE UPDATE, DELETE ON public.site_page_revisions FROM psf_app;
  END IF;
  IF to_regclass('public.media_versions') IS NOT NULL THEN
    REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.media_versions FROM psf_app;
  END IF;
  -- A no-ACL restore also recreates PostgreSQL's PUBLIC function defaults.
  IF to_regprocedure('public.psf_ensure_analytics_partitions()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.psf_ensure_analytics_partitions() FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.psf_ensure_analytics_partitions() TO psf_app;
  END IF;
  IF to_regprocedure('public.psf_media_version_before()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.psf_media_version_before() FROM PUBLIC, psf_app;
  END IF;
  IF to_regprocedure('public.psf_media_version_after()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.psf_media_version_after() FROM PUBLIC, psf_app;
  END IF;
  IF to_regprocedure('public.psf_purge_custom_page(text,integer)') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.psf_purge_custom_page(text,integer) FROM PUBLIC;
    GRANT EXECUTE ON FUNCTION public.psf_purge_custom_page(text,integer) TO psf_app;
  END IF;
END
$$;
ALTER DEFAULT PRIVILEGES FOR ROLE psf_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO psf_app;
ALTER DEFAULT PRIVILEGES FOR ROLE psf_owner IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO psf_app;
COMMIT;

-- Expected result: t | f | f | f | f. Audit writes are append-only; no schema CREATE.
SELECT has_table_privilege('psf_app', 'public.audit_log', 'INSERT') AS audit_insert,
       has_table_privilege('psf_app', 'public.audit_log', 'UPDATE') AS audit_update,
       has_table_privilege('psf_app', 'public.audit_log', 'DELETE') AS audit_delete,
       has_table_privilege('psf_app', 'public.audit_log', 'TRUNCATE') AS audit_truncate,
       has_schema_privilege('psf_app', 'public', 'CREATE') AS schema_create;
