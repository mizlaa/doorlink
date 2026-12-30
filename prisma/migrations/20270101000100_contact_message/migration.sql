-- Additive only: messages from people without an account.
-- IF NOT EXISTS, so a database that got this table from `npm run db:push` can still be brought up to date.
CREATE TABLE IF NOT EXISTS "ContactMessage" (
    "id" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "handledAt" TIMESTAMP(3),
    "handledBy" TEXT,

    CONSTRAINT "ContactMessage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ContactMessage_handledAt_createdAt_idx" ON "ContactMessage"("handledAt", "createdAt");

ALTER TABLE "ContactMessage" ENABLE ROW LEVEL SECURITY;
