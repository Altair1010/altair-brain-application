-- supabase/migrations/20260713010100_checks_fts.sql
-- Postgres/Supabase. Tên bảng & cột do Prisma sinh là case-sensitive nên phải để trong "...".
-- Enforce ở tầng DB: CHECK enum · reason non-empty · no-self-link · full-text.
-- RLS + signup cap: deferred to M1.5

-- 0) Extension unaccent (cho FTS bỏ dấu) -------------------------------------
CREATE EXTENSION IF NOT EXISTS unaccent;

-- 1) CHECK constraint cho enum (sinh từ lib/constants.ts) --------------------
ALTER TABLE "Item"
  ADD CONSTRAINT item_type_chk       CHECK ("type"   IN ('NOTE','TASK','EVENT','LINK')),
  ADD CONSTRAINT item_status_chk     CHECK ("status" IN ('INBOX','FILED','ARCHIVED')),
  ADD CONSTRAINT item_taskstatus_chk CHECK ("taskStatus" IS NULL OR "taskStatus" IN ('TODO','DOING','DONE')),
  ADD CONSTRAINT item_priority_chk   CHECK ("priority" IN ('NONE','LOW','MEDIUM','HIGH'));

ALTER TABLE "ItemVersion"
  ADD CONSTRAINT version_reason_chk     CHECK (btrim("reason") <> ''),           -- non-empty
  ADD CONSTRAINT version_authorkind_chk CHECK ("authorKind" IN ('USER','AI_APPLIED','SYSTEM'));

ALTER TABLE "ItemLink"
  ADD CONSTRAINT itemlink_no_self CHECK ("sourceId" <> "targetId"),
  ADD CONSTRAINT itemlink_src_chk CHECK ("source" IN ('MANUAL','AI_SUGGESTED')),
  ADD CONSTRAINT itemlink_sta_chk CHECK ("status" IN ('PENDING','ACCEPTED','REJECTED'));

ALTER TABLE "AiSuggestion"
  ADD CONSTRAINT aisuggestion_action_chk CHECK ("action" IN ('SUMMARIZE','SUGGEST_TAGS','SUGGEST_LINKS','SUGGEST_SPACE')),
  ADD CONSTRAINT aisuggestion_status_chk CHECK ("status" IN ('PENDING','ACCEPTED','EDITED','REJECTED'));

ALTER TABLE "Attachment"
  ADD CONSTRAINT attachment_kind_chk CHECK ("kind" IN ('IMAGE','FILE'));

ALTER TABLE "Setting"
  ADD CONSTRAINT setting_aimode_chk CHECK ("aiMode" IN ('OFF','ON_DEMAND','PROACTIVE')),
  ADD CONSTRAINT setting_theme_chk  CHECK ("theme"  IN ('DARK','LIGHT'));

-- 2) Full-text: tsvector + GIN + trigger --------------------------------------
ALTER TABLE "Item" ADD COLUMN tsv tsvector;

CREATE FUNCTION item_tsv_update() RETURNS trigger AS $$
BEGIN
  NEW.tsv :=
    setweight(to_tsvector('simple', unaccent(coalesce(NEW."title",''))), 'A') ||
    setweight(to_tsvector('simple', unaccent(coalesce(NEW."plainText",''))), 'B');
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER item_tsv_trg BEFORE INSERT OR UPDATE OF "title","plainText"
  ON "Item" FOR EACH ROW EXECUTE FUNCTION item_tsv_update();

CREATE INDEX item_tsv_gin ON "Item" USING GIN (tsv);
-- Query: WHERE tsv @@ websearch_to_tsquery('simple', unaccent($1)) AND "deletedAt" IS NULL
