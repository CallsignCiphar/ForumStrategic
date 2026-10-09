-- Run in the restored PSF database as postgres, after pg_restore --role=psf_owner.
-- Existing psf_owner and psf_app roles are required. Coolify omits owners and ACLs.
-- Do not run this against an unrelated database or change an applied migration.
BEGIN;
ALTER SCHEMA public OWNER TO psf_owner;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO psf_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO psf_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO psf_app;
REVOKE UPDATE, DELETE, TRUNCATE ON public.audit_log FROM psf_app;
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
