-- PSF production database bootstrap. Run ONCE as the Postgres superuser (Coolify's default "postgres" user):
--   psql "postgres://postgres:<superuser-password>@<host>:5432/postgres" \
--        -v owner_pw="'<owner-password>'" -v app_pw="'<app-password>'" -f deploy/postgres-roles.sql
-- psf_owner owns the schema and runs migrations. psf_app (used by the API) can only read/write rows.

CREATE ROLE psf_owner LOGIN PASSWORD :owner_pw;
CREATE ROLE psf_app LOGIN PASSWORD :app_pw;
CREATE DATABASE psf OWNER psf_owner;

\connect psf

ALTER SCHEMA public OWNER TO psf_owner;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO psf_app;
ALTER DEFAULT PRIVILEGES FOR ROLE psf_owner IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO psf_app;
ALTER DEFAULT PRIVILEGES FOR ROLE psf_owner IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO psf_app;

-- Extensions need superuser; create them here so migrations (run as psf_owner) find them.
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
