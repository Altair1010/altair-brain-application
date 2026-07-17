import { test, expect } from '@playwright/test';
import { login, adminClient, E2E_EMAIL } from './fixtures';
import type { SupabaseClient } from '@supabase/supabase-js';

// M5b — Library: autosave debounce (1 PATCH + 1 ItemVersion), wiki-link '[[' (MANUAL ItemLink),
// detail Empty state. Seed trực tiếp qua adminClient (id + updatedAt NOT NULL, không có DB default).

async function e2eUserId(admin: SupabaseClient): Promise<string> {
  const { data } = await admin.auth.admin.listUsers();
  const u = data?.users.find((x) => x.email === E2E_EMAIL);
  if (!u) throw new Error('e2e user không tồn tại');
  return u.id;
}

// Dọn sạch mọi bảng liên quan cho user (thứ tự: con trước cha).
async function resetAll(admin: SupabaseClient, uid: string) {
  await admin.from('ItemLink').delete().eq('userId', uid);
  await admin.from('ItemVersion').delete().eq('userId', uid);
  await admin.from('ItemSpace').delete().eq('userId', uid);
  await admin.from('ItemTag').delete().eq('userId', uid);
  await admin.from('Item').delete().eq('userId', uid);
}

// id = cuid ở Prisma nhưng DB không có default → phải tự cấp. updatedAt cũng NOT NULL, không default.
function genId(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

async function seedItem(
  admin: SupabaseClient,
  uid: string,
  fields: { title: string; content?: string; plainText?: string; type?: string; status?: string },
): Promise<string> {
  const id = genId('itm');
  const now = new Date().toISOString();
  const { error } = await admin.from('Item').insert({
    id,
    userId: uid,
    type: fields.type ?? 'NOTE',
    status: fields.status ?? 'FILED',
    title: fields.title,
    content: fields.content ?? '',
    plainText: fields.plainText ?? '',
    createdAt: now,
    updatedAt: now,
  });
  if (error) throw new Error(`seedItem lỗi: ${error.message}`);
  return id;
}

let sourceId: string;
let targetId: string;

test.beforeEach(async () => {
  const admin = adminClient();
  const uid = await e2eUserId(admin);
  await resetAll(admin, uid);

  // Target seed TRƯỚC (updatedAt cũ hơn) — không quan trọng thứ tự cho các assertion.
  targetId = await seedItem(admin, uid, { title: 'Target Note' });
  // Source: ZERO ItemVersion khi bắt đầu (chưa insert version nào).
  sourceId = await seedItem(admin, uid, { title: 'Source Note' });
});

test.afterAll(async () => {
  const admin = adminClient();
  const uid = await e2eUserId(admin);
  await resetAll(admin, uid);
});

test('autosave debounce → đúng 1 PATCH + đúng 1 ItemVersion', async ({ page }) => {
  const admin = adminClient();
  const uid = await e2eUserId(admin);

  await login(page);
  await page.goto('/library');

  // Đếm PATCH TRƯỚC khi gõ.
  let patchCount = 0;
  page.on('request', (r) => {
    if (r.method() === 'PATCH' && r.url().includes('/api/item/')) patchCount++;
  });

  // Chọn row nguồn (title 'Source Note').
  await page.getByTestId('library-row').filter({ hasText: 'Source Note' }).click();

  const editor = page.locator('.ProseMirror');
  await expect(editor).toBeVisible();

  // Gõ 10 ký tự nhanh — debounce 800ms phải gom về 1 PATCH.
  await editor.click();
  await page.keyboard.type('abcdefghij');

  // Chờ debounce flush.
  await expect(page.getByTestId('autosave-status')).toHaveText(/Đã lưu/, { timeout: 4000 });

  // Biên an toàn để chắc chắn không có PATCH thứ 2 nào bay ra sau đó.
  await page.waitForTimeout(1200);
  expect(patchCount, `số PATCH = ${patchCount}`).toBe(1);

  // DB: đúng 1 ItemVersion cho source, reason non-empty.
  const { data: versions } = await admin
    .from('ItemVersion')
    .select('reason')
    .eq('itemId', sourceId);
  expect(versions?.length, 'số ItemVersion').toBe(1);
  expect((versions?.[0]?.reason ?? '').trim().length, 'reason non-empty').toBeGreaterThan(0);
});

test("'[[' tạo ItemLink MANUAL tới target", async ({ page }) => {
  const admin = adminClient();

  await login(page);
  await page.goto('/library');

  await page.getByTestId('library-row').filter({ hasText: 'Source Note' }).click();

  const editor = page.locator('.ProseMirror');
  await expect(editor).toBeVisible();

  await editor.click();
  await page.keyboard.type('[[Target');

  const option = page.getByTestId('wiki-option').first();
  await expect(option).toBeVisible({ timeout: 4000 });
  await option.click();

  // Poll DB tới khi link xuất hiện.
  await expect
    .poll(
      async () => {
        const { data } = await admin.from('ItemLink').select('*').eq('sourceId', sourceId);
        return data?.length ?? 0;
      },
      { timeout: 5000 },
    )
    .toBe(1);

  const { data: links } = await admin.from('ItemLink').select('*').eq('sourceId', sourceId);
  expect(links?.[0]?.source).toBe('MANUAL');
  expect(links?.[0]?.targetId).toBe(targetId);
});

test('detail Empty state khi chưa chọn mục', async ({ page }) => {
  await login(page);
  await page.goto('/library');
  await expect(page.getByText('Chọn một mục')).toBeVisible();
});
