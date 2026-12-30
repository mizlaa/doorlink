-- Additive only: one new table recording which legal document version was accepted.
-- It skips anything already there, so a database that got this table from
-- `npm run db:push` can still be brought up to date with `npm run db:deploy`.
CREATE TABLE IF NOT EXISTS "LegalAcceptance" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "document" TEXT NOT NULL,
    "version" TEXT NOT NULL,
    "context" TEXT NOT NULL,
    "contextRef" TEXT,
    "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LegalAcceptance_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LegalAcceptance_userId_document_idx" ON "LegalAcceptance"("userId", "document");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "LegalAcceptance_document_version_idx" ON "LegalAcceptance"("document", "version");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LegalAcceptance_userId_fkey' AND conrelid = '"LegalAcceptance"'::regclass) THEN
    ALTER TABLE "LegalAcceptance" ADD CONSTRAINT "LegalAcceptance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- Supabase exposes the public schema over its REST API. Row level security
-- with no policy keeps this table closed to it (see prisma/rls.sql).
ALTER TABLE "LegalAcceptance" ENABLE ROW LEVEL SECURITY;
