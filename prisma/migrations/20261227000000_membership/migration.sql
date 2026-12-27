ALTER TYPE "Role" ADD VALUE 'OWNER' BEFORE 'ADMIN';
ALTER TABLE "Photo" ALTER COLUMN "content" DROP NOT NULL;

CREATE TABLE "Membership" (
    "personId" text PRIMARY KEY,
    "email" text UNIQUE,
    "authId" uuid UNIQUE,
    "role" "Role" NOT NULL DEFAULT 'VIEWER',
    "tokenHash" text UNIQUE,
    "expiresAt" timestamp(3),
    "lastSent" timestamp(3),
    CONSTRAINT "membership_identity" CHECK (
       ("email" IS NOT NULL AND "tokenHash" IS NULL)
       OR ("tokenHash" IS NOT NULL AND "email" IS NULL AND "authId" IS NULL AND "expiresAt" IS NOT NULL)
    )
);
CREATE TABLE "Login" (
    "sessionId" uuid PRIMARY KEY,
    "personId" text NOT NULL REFERENCES "Membership"("personId") ON DELETE CASCADE ON UPDATE CASCADE,
    "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "Login_personId_idx" ON "Login"("personId");

-- Seluruh akses data keluarga melalui server, bukan Data API publik.
ALTER TABLE "Membership" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Login" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Family" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Photo" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Change" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Invitation" ENABLE ROW LEVEL SECURITY;
