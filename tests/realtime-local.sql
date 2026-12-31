-- Jalankan dengan psql hanya di klaster PostgreSQL uji baru. Seluruh fixture
-- dan peran bersifat sementara; realtime.send di sini hanya meniru INSERT.
\set ON_ERROR_STOP on
BEGIN;
DO $$
BEGIN
  IF current_database() <> 'akar_realtime_fixture' OR inet_server_addr() IS NOT NULL
    OR to_regnamespace('realtime') IS NOT NULL OR to_regclass('public."Family"') IS NOT NULL THEN
    RAISE EXCEPTION 'Gunakan database uji kosong lewat Unix socket';
  END IF;
END $$;

\ir ../prisma/migrations/20261226000000_init/migration.sql
COMMIT;
BEGIN;
\ir ../prisma/migrations/20261227000000_membership/migration.sql
COMMIT;
BEGIN;
\ir ../prisma/migrations/20261227000001_owner/migration.sql
INSERT INTO public."Family"(id, tree, "updatedAt")
VALUES ('family', '{"title":"Uji Fiktif","people":[],"relations":[]}', now());
-- Cabang PostgreSQL biasa.
\ir ../prisma/migrations/20261230000000_family_realtime/migration.sql

CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA realtime;
CREATE SCHEMA auth;
CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS
  $$ SELECT current_setting('request.jwt.claims', true)::jsonb $$;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT (auth.jwt()->>'sub')::uuid $$;
CREATE FUNCTION realtime.topic() RETURNS text LANGUAGE sql STABLE AS
  $$ SELECT nullif(current_setting('realtime.topic', true), '') $$;
CREATE TABLE realtime.messages(topic text, extension text, private boolean, event text, payload jsonb);
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;
GRANT USAGE ON SCHEMA realtime, auth TO anon, authenticated;
GRANT SELECT, INSERT ON realtime.messages TO anon, authenticated;
CREATE FUNCTION realtime.send(jsonb, text, text, boolean) RETURNS void LANGUAGE sql AS
  $$ INSERT INTO realtime.messages VALUES ($3, 'broadcast', $4, $2, $1 || jsonb_build_object('id', gen_random_uuid())) $$;

\ir ../prisma/migrations/20261230000000_family_realtime/migration.sql
\ir realtime-staging.sql
-- ROLLBACK dari pengujian staging juga menghapus fixture dalam transaksi ini.
