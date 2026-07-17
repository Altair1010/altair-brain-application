-- supabase/migrations/20260716010000_attachment_unique_fix.sql
-- M10: Fix Attachment dedup semantics.
-- Old: @@unique([userId, sha256]) — prevented 2 rows for same user+file (wrong).
-- New: @@unique([itemId, sha256]) — 1 attachment per item per file; storage object
--      is still deduped at path level (<userId>/<sha256>), multiple items can ref same object.

-- Drop old unique constraint (Prisma-generated name)
ALTER TABLE "Attachment" DROP CONSTRAINT IF EXISTS "Attachment_userId_sha256_key";
-- Prisma tạo UNIQUE INDEX thay vì CONSTRAINT — cần drop cả index
DROP INDEX IF EXISTS "Attachment_userId_sha256_key";

-- Add new per-item unique constraint
ALTER TABLE "Attachment" ADD CONSTRAINT "Attachment_itemId_sha256_key" UNIQUE ("itemId", "sha256");

-- Index for gc:uploads (find storage keys with no remaining Attachment refs per user)
CREATE INDEX IF NOT EXISTS "Attachment_userId_sha256_idx" ON "Attachment" ("userId", "sha256");
