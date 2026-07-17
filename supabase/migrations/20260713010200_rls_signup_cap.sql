-- supabase/migrations/20260713010200_rls_signup_cap.sql
-- M1.5 T1 — DB gate: RLS (owner-only) trên 11 bảng + signup cap (≤5) + auto-seed user mới.
-- Postgres/Supabase. Tên bảng & cột do Prisma sinh là case-sensitive → luôn để trong "...".
-- auth.uid() / auth.users nằm ở schema `auth`.

-- 1) Row Level Security: mỗi bảng userId-owned → policy owner-only ---------------
ALTER TABLE "Item" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "item_owner" ON "Item" USING ("userId" = auth.uid()) WITH CHECK ("userId" = auth.uid());

ALTER TABLE "Space" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "space_owner" ON "Space" USING ("userId" = auth.uid()) WITH CHECK ("userId" = auth.uid());

ALTER TABLE "ItemSpace" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "itemspace_owner" ON "ItemSpace" USING ("userId" = auth.uid()) WITH CHECK ("userId" = auth.uid());

ALTER TABLE "Tag" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tag_owner" ON "Tag" USING ("userId" = auth.uid()) WITH CHECK ("userId" = auth.uid());

ALTER TABLE "ItemTag" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "itemtag_owner" ON "ItemTag" USING ("userId" = auth.uid()) WITH CHECK ("userId" = auth.uid());

ALTER TABLE "ItemLink" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "itemlink_owner" ON "ItemLink" USING ("userId" = auth.uid()) WITH CHECK ("userId" = auth.uid());

ALTER TABLE "ItemVersion" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "itemversion_owner" ON "ItemVersion" USING ("userId" = auth.uid()) WITH CHECK ("userId" = auth.uid());

ALTER TABLE "Attachment" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "attachment_owner" ON "Attachment" USING ("userId" = auth.uid()) WITH CHECK ("userId" = auth.uid());

ALTER TABLE "AiSuggestion" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "aisuggestion_owner" ON "AiSuggestion" USING ("userId" = auth.uid()) WITH CHECK ("userId" = auth.uid());

ALTER TABLE "PromptRun" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "promptrun_owner" ON "PromptRun" USING ("userId" = auth.uid()) WITH CHECK ("userId" = auth.uid());

ALTER TABLE "Setting" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "setting_owner" ON "Setting" USING ("userId" = auth.uid()) WITH CHECK ("userId" = auth.uid());

-- 1b) Table GRANTs: RLS được kiểm SAU quyền GRANT. Bảng Prisma sinh chỉ cấp DML
-- cho postgres → session user (authenticated) dính 42501 trước cả khi RLS chạy.
-- Cấp DML cho authenticated + service_role (KHÔNG cấp anon). Policy owner-only vẫn gác userId.
GRANT SELECT, INSERT, UPDATE, DELETE ON public."Item"         TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."Space"        TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."ItemSpace"    TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."Tag"          TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."ItemTag"      TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."ItemLink"     TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."ItemVersion"  TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."Attachment"   TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."AiSuggestion" TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."PromptRun"    TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public."Setting"      TO authenticated, service_role;

-- 2) Signup cap: chặn cứng khi đã đủ 5 tài khoản -------------------------------
CREATE FUNCTION enforce_user_cap() RETURNS trigger AS $$
BEGIN
  IF (SELECT count(*) FROM auth.users) >= 5 THEN
    RAISE EXCEPTION 'signup closed: max 5 accounts';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER user_cap_trg BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION enforce_user_cap();

-- 3) Auto-seed user mới: mirror seedDefaultsForUser (Setting + 3 Space) ---------
-- SECURITY DEFINER: trigger chạy trong ngữ cảnh auth insert, cần quyền ghi public.
-- "Space"/"Setting" không có DB default cho id & updatedAt (Prisma cấp ở app) →
-- phải set trong trigger, nếu không INSERT sẽ fail.
-- Schema-qualify public.*: GoTrue chạy với search_path=auth → tên không qualify
-- sẽ trỏ auth.* và fail 42P01. Luôn ghi rõ public."...".
CREATE FUNCTION handle_new_user() RETURNS trigger AS $$
BEGIN
  INSERT INTO public."Setting" ("id", "userId", "updatedAt")
    VALUES (gen_random_uuid()::text, NEW.id, now());

  INSERT INTO public."Space" ("id", "userId", "name", "icon", "color", "sortOrder", "updatedAt")
    VALUES
      (gen_random_uuid()::text, NEW.id, 'space_work',  'briefcase', '#8A7BE0', 0, now()),
      (gen_random_uuid()::text, NEW.id, 'space_life',  'heart',     '#E07B9A', 1, now()),
      (gen_random_uuid()::text, NEW.id, 'space_study', 'book',      '#7BE0B0', 2, now());

  RETURN NEW;
END $$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
