CREATE UNIQUE INDEX "Membership_single_owner" ON "Membership" ("role") WHERE "role" = 'OWNER';
ALTER TABLE "Membership" ADD CONSTRAINT "membership_active_admin"
    CHECK ("role" <> 'ADMIN' OR "authId" IS NOT NULL);

-- Bootstrap sekali, hanya untuk pohon asli yang memiliki tepat satu profil.
INSERT INTO "Membership" ("personId", "email", "role")
SELECT tree->'people'->0->>'id', lower(trim(tree->'people'->0->>'email')), 'OWNER'
FROM "Family" WHERE id = 'family' AND jsonb_array_length(tree->'people') = 1
  AND coalesce(trim(tree->'people'->0->>'email'), '') <> '';
