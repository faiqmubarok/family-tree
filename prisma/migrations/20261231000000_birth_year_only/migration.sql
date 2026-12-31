BEGIN;
SET LOCAL lock_timeout = '5s';

-- Cegah perubahan pohon selama konversi. Pertahankan posisi, urutan,
-- relasi dan tanggal wafat persis seperti sebelumnya.
LOCK TABLE public."Family" IN SHARE ROW EXCLUSIVE MODE;

UPDATE public."Family" AS f
SET tree = jsonb_set(f.tree, '{people}', (
      SELECT jsonb_agg(
        CASE WHEN p->>'birth' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
          THEN jsonb_set(p - 'birthplace', '{birth}', to_jsonb(left(p->>'birth', 4)))
          ELSE p - 'birthplace'
        END ORDER BY ord
      )
      FROM jsonb_array_elements(f.tree->'people') WITH ORDINALITY AS members(p, ord)
    )),
    revision = revision + 1,
    "updatedAt" = CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
WHERE EXISTS (
  SELECT 1 FROM jsonb_array_elements(f.tree->'people') AS member(p)
  WHERE p ? 'birthplace' OR length(p->>'birth') = 10
);

-- Tolak penulisan format lama dari klien atau proses impor yang belum diperbarui.
ALTER TABLE public."Family" ADD CONSTRAINT family_birth_year_only CHECK (
  NOT jsonb_path_exists(tree, '$.people[*] ? (
    exists(@.birthplace) || @.birth.type() != "string" ||
    !(@.birth like_regex "^([0-9]{4})?$") || @.birth == "0000"
  )')
);
COMMIT;
