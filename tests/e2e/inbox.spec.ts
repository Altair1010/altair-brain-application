import { test, expect } from '@playwright/test';
import { login, adminClient, E2E_EMAIL } from './fixtures';
import type { SupabaseClient } from '@supabase/supabase-js';

// F3 — Inbox: dọn thủ công, không nag. AI (nút "Gợi ý sắp xếp") chỉ hiện khi aiMode !== 'OFF'.

async function e2eUserId(admin: SupabaseClient): Promise<string> {
  const { data } = await admin.auth.admin.listUsers();
  const u = data?.users.find((x) => x.email === E2E_EMAIL);
  if (!u) throw new Error('e2e user không tồn tại');
  return u.id;
}

async function resetItems(admin: SupabaseClient, uid: string) {
  await admin.from('ItemSpace').delete().eq('userId', uid);
  await admin.from('ItemTag').delete().eq('userId', uid);
  await admin.from('Item').delete().eq('userId', uid);
}

async function setAiMode(admin: SupabaseClient, uid: string, mode: string) {
  await admin.from('Setting').update({ aiMode: mode }).eq('userId', uid);
}

// Mở Quick Capture bền vững: chờ hydrate (heading), retry Ctrl+K tới khi textarea hiện.
async function openCapture(page: import('@playwright/test').Page) {
  await expect(page.getByRole('heading', { name: 'Hộp thư' })).toBeVisible();
  const ta = page.getByPlaceholder('Ghi một điều…');
  await expect(async () => {
    await page.keyboard.press('Control+k');
    await expect(ta).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 10000 });
  return ta;
}

test.beforeEach(async () => {
  const admin = adminClient();
  const uid = await e2eUserId(admin);
  await resetItems(admin, uid);
  await setAiMode(admin, uid, 'ON_DEMAND'); // mặc định cho các test khác
});

test.afterAll(async () => {
  const admin = adminClient();
  const uid = await e2eUserId(admin);
  await resetItems(admin, uid);
  await setAiMode(admin, uid, 'ON_DEMAND');
});

test('capture → item hiện đầu Inbox < 1s', async ({ page }) => {
  const marker = `inbox-${Date.now()}`;
  await login(page);
  await page.goto('/inbox');

  const textarea = await openCapture(page);
  await textarea.fill(marker);

  const start = Date.now();
  await textarea.press('Enter');
  await expect(page.getByText(marker)).toBeVisible({ timeout: 1000 });
  const elapsed = Date.now() - start;
  expect(elapsed, `xuất hiện sau ${elapsed}ms`).toBeLessThan(1000);
});

test('aiMode=OFF ⇒ DOM không có nút "Gợi ý sắp xếp"', async ({ page }) => {
  const admin = adminClient();
  const uid = await e2eUserId(admin);
  await setAiMode(admin, uid, 'OFF');

  await login(page);
  await page.goto('/inbox');
  // Chờ list render (empty state là đủ) rồi assert nút vắng mặt.
  await expect(page.getByRole('heading', { name: 'Hộp thư' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gợi ý sắp xếp' })).toHaveCount(0);
});

test('aiMode=ON_DEMAND ⇒ nút "Gợi ý sắp xếp" hiện (disabled placeholder)', async ({ page }) => {
  await login(page);
  await page.goto('/inbox');
  const btn = page.getByRole('button', { name: 'Gợi ý sắp xếp' });
  await expect(btn).toBeVisible();
  await expect(btn).toBeDisabled();
});

test('Gán Space → Xong → FILED → biến khỏi Inbox', async ({ page }) => {
  const admin = adminClient();
  const uid = await e2eUserId(admin);
  const marker = `file-${Date.now()}`;

  await login(page);
  await page.goto('/inbox');
  const ta = await openCapture(page);
  await ta.fill(marker);
  await ta.press('Enter');

  const row = page.locator('div.rounded-xl').filter({ hasText: marker });
  await expect(row).toBeVisible({ timeout: 1000 });

  // Gán Space (menu item đầu tiên từ seed) rồi Xong với cái này.
  await row.getByRole('button', { name: 'Gán Space' }).click();
  // Space panel mở inline; chọn Space đầu tiên (seed) rồi Xong.
  await row.getByRole('button', { name: 'space_work' }).click();
  await row.getByRole('button', { name: 'Xong với cái này' }).click();

  await expect(page.getByText(marker)).toHaveCount(0);

  const { data: items } = await admin
    .from('Item')
    .select('status')
    .eq('userId', uid)
    .eq('title', marker);
  expect(items?.[0]?.status).toBe('FILED');
});

test('Xóa → toast Hoàn tác 10s → khôi phục', async ({ page }) => {
  const marker = `del-${Date.now()}`;
  await login(page);
  await page.goto('/inbox');
  const ta = await openCapture(page);
  await ta.fill(marker);
  await ta.press('Enter');

  const row = page.locator('div.rounded-xl').filter({ hasText: marker });
  await expect(row).toBeVisible({ timeout: 1000 });

  await row.getByRole('button', { name: 'Xóa' }).click();
  await expect(page.getByText(marker)).toHaveCount(0);

  await page.getByRole('button', { name: 'Hoàn tác' }).click();
  await expect(page.getByText(marker)).toBeVisible({ timeout: 2000 });
});
