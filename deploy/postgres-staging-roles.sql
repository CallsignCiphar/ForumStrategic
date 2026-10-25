-- Fresh, isolated staging PostgreSQL cluster ONLY. Never run in production.
-- Use independent secrets via psql owner_pw/app_pw variables (same quoting as postgres-roles.sql).
-- Applied PSF migrations require these role names; isolation is by cluster/credentials.
-- Any existing role/database is an error. Do not turn this into an upsert.
\set ON_ERROR_STOP on
CREATE ROLE psf_owner LOGIN PASSWORD :owner_pw;
CREATE ROLE psf_app LOGIN PASSWORD :app_pw;
CREATE DATABASE psf_staging OWNER psf_owner;

\connect psf_staging

ALTER SCHEMA public OWNER TO psf_owner;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO psf_app;
ALTER DEFAULT PRIVILEGES FOR ROLE psf_owner IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO psf_app;
ALTER DEFAULT PRIVILEGES FOR ROLE psf_owner IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO psf_app;

-- Extensions need superuser; create them here so migrations (run as psf_owner) find them.
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
