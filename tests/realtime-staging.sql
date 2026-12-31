-- Khusus Supabase uji dengan pohon fiktif dan partisi Realtime hari ini.
-- Jalankan setelah persetujuan migrasi. Semua perubahan dibatalkan.
BEGIN;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public."Family" WHERE id = 'family' AND tree->>'title' = 'Uji Fiktif') THEN
    RAISE EXCEPTION 'Gunakan proyek uji khusus';
  END IF;
END $$;

INSERT INTO public."Membership" ("personId", email, "authId")
VALUES ('uji-realtime', 'realtime@example.org', '00000000-0000-4000-8000-000000000001');
INSERT INTO public."Login" ("personId", "sessionId")
VALUES ('uji-realtime', '00000000-0000-4000-8000-000000000002');

DO $$
DECLARE
  n integer;
  rev integer;
BEGIN
  SELECT count(*) INTO n FROM realtime.messages WHERE topic = 'family:family';
  BEGIN
    UPDATE public."Family" SET revision = revision + 1 WHERE id = 'family';
    RAISE EXCEPTION 'Uji rollback' USING ERRCODE = 'Z0001';
  EXCEPTION WHEN SQLSTATE 'Z0001' THEN NULL;
  END;
  IF (SELECT count(*) FROM realtime.messages WHERE topic = 'family:family') <> n THEN
    RAISE EXCEPTION 'Rollback masih menghasilkan pesan';
  END IF;
  UPDATE public."Family" SET revision = revision WHERE id = 'family';
  UPDATE public."Family" SET revision = revision + 1 WHERE id = 'family' RETURNING revision INTO rev;
  IF (SELECT count(*) FROM realtime.messages WHERE topic = 'family:family') <> n + 1 OR NOT EXISTS (
    SELECT 1 FROM realtime.messages WHERE topic = 'family:family' AND private
      AND event = 'family-updated' AND payload - 'id' = jsonb_build_object('revision', rev)
  ) THEN RAISE EXCEPTION 'Jumlah atau payload pesan salah'; END IF;
  PERFORM set_config('akar.test_revision', rev::text, true);
END $$;

SET LOCAL ROLE authenticated;
SET LOCAL realtime.topic = 'family:family';
SET LOCAL request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated"}';
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM realtime.messages WHERE topic = 'family:family') THEN
    RAISE EXCEPTION 'Token biasa bisa membaca pesan';
  END IF;
  PERFORM set_config('request.jwt.claims', jsonb_build_object(
    'sub', '00000000-0000-4000-8000-000000000003', 'role', 'authenticated', 'scope', 'family:family',
    'iat', floor(extract(epoch FROM now())), 'exp', floor(extract(epoch FROM now())) + 300,
    'member_id', '00000000-0000-4000-8000-000000000001',
    'login_hash', encode(sha256(convert_to('00000000-0000-4000-8000-000000000002', 'UTF8')), 'hex')
  )::text, true);
  PERFORM set_config('realtime.topic', 'family:lain', true);
  IF EXISTS (SELECT 1 FROM realtime.messages WHERE topic = 'family:family') THEN
    RAISE EXCEPTION 'Topik lain bisa membaca pesan';
  END IF;
  PERFORM set_config('realtime.topic', 'family:family', true);
  IF NOT EXISTS (SELECT 1 FROM realtime.messages WHERE topic = 'family:family'
    AND payload - 'id' = jsonb_build_object('revision', current_setting('akar.test_revision')::integer)) THEN
    RAISE EXCEPTION 'Anggota aktif tidak menerima pesan';
  END IF;
  BEGIN
    INSERT INTO realtime.messages(topic, extension, private, event, payload)
      VALUES ('family:family', 'broadcast', true, 'family-updated', '{"revision":0}');
    RAISE EXCEPTION 'Browser bisa mengirim pesan';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
RESET ROLE;
DELETE FROM public."Login" WHERE "personId" = 'uji-realtime';
SET LOCAL ROLE authenticated;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM realtime.messages WHERE topic = 'family:family') THEN
    RAISE EXCEPTION 'Sesi dicabut masih bisa membaca pesan';
  END IF;
END $$;
ROLLBACK;
