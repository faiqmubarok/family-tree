-- PostgreSQL lokal tidak memerlukan extension atau role Supabase.
DO $migration$
BEGIN
  IF to_regnamespace('realtime') IS NULL THEN RETURN; END IF;
  PERFORM set_config('lock_timeout', '3s', true);
  IF to_regprocedure('realtime.send(jsonb,text,text,boolean)') IS NULL THEN
    RAISE EXCEPTION 'Supabase Realtime belum tersedia';
  END IF;
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid = 'realtime.messages'::regclass) THEN
    RAISE EXCEPTION 'RLS Realtime wajib aktif';
  END IF;

  CREATE SCHEMA IF NOT EXISTS akar_private;
  REVOKE ALL ON SCHEMA akar_private FROM PUBLIC;
  GRANT USAGE ON SCHEMA akar_private TO authenticated;

  -- Tidak memberikan hak baca Membership atau Login kepada browser.
  CREATE FUNCTION akar_private.can_receive_family() RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $fn$
    SELECT auth.uid() IS NOT NULL
      AND auth.jwt()->>'scope' = 'family:family'
      AND (auth.jwt()->>'exp')::bigint > extract(epoch FROM now())
      AND (auth.jwt()->>'exp')::bigint - (auth.jwt()->>'iat')::bigint BETWEEN 1 AND 300
      AND EXISTS (
        SELECT 1 FROM public."Membership" m
        JOIN public."Login" l ON l."personId" = m."personId"
        WHERE m."authId" = (auth.jwt()->>'member_id')::uuid
          AND m.email IS NOT NULL
          AND encode(sha256(convert_to(l."sessionId"::text, 'UTF8')), 'hex') = auth.jwt()->>'login_hash'
      )
  $fn$;
  REVOKE ALL ON FUNCTION akar_private.can_receive_family() FROM PUBLIC;
  GRANT EXECUTE ON FUNCTION akar_private.can_receive_family() TO authenticated;

  CREATE POLICY family_receive ON realtime.messages FOR SELECT TO authenticated
    USING (extension = 'broadcast' AND topic = 'family:family'
      AND (SELECT realtime.topic()) = 'family:family' AND (SELECT akar_private.can_receive_family()));
  CREATE POLICY family_no_publish ON realtime.messages AS RESTRICTIVE FOR INSERT TO anon, authenticated
    WITH CHECK ((SELECT realtime.topic()) IS DISTINCT FROM 'family:family' AND topic <> 'family:family');

  CREATE FUNCTION akar_private.notify_family() RETURNS trigger
  LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $fn$
  BEGIN
    PERFORM realtime.send(jsonb_build_object('revision', NEW.revision), 'family-updated', 'family:family', true);
    RETURN NEW;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Notifikasi revisi keluarga gagal (%)', SQLSTATE;
    RETURN NEW;
  END
  $fn$;
  REVOKE ALL ON FUNCTION akar_private.notify_family() FROM PUBLIC;
  CREATE TRIGGER family_updated AFTER UPDATE OF revision ON public."Family"
    FOR EACH ROW WHEN (NEW.id = 'family' AND OLD.revision IS DISTINCT FROM NEW.revision)
    EXECUTE FUNCTION akar_private.notify_family();
END
$migration$;
