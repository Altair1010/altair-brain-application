import { test, expect } from '@playwright/test';
import { login, adminClient, E2E_EMAIL } from './fixtures';
import type { SupabaseClient } from '@supabase/supabase-js';

// F1 — Quick Capture: ghi ≤3s, không AI. Query DB qua service role (bỏ RLS) để xác minh kết quả.

async function e2eUserId(admin: SupabaseClient): Promise<string> {
  const { data } = await admin.auth.admin.listUsers();
  const u = data?.users.find((x) => x.email === E2E_EMAIL);
  if (!u) throw new Error('e2e user không tồn tại');
  return u.id;
}

test.afterAll(async () => {
  // Dọn item test để lần chạy sau sạch (global-setup cũng purge, đây là phòng xa).
  const admin = adminClient();
  const uid = await e2eUserId(admin);
  await admin.from('Item').delete().eq('userId', uid);
});

test('Ctrl+K → gõ → Enter: lưu item INBOX < 3s, không tạo PromptRun', async ({ page }) => {
  const admin = adminClient();
  const uid = await e2eUserId(admin);
  const marker = `qc-${Date.now()}`;

  await login(page);

  const start = Date.now();
  await page.keyboard.press('Control+k');
  const textarea = page.getByPlaceholder('Ghi một điều…');
  await expect(textarea).toBeFocused();
  await textarea.fill(marker);
  await textarea.press('Enter');

  // Xác nhận UI: toast "Đã lưu" (thao tác capture: Ctrl+K + Enter = 2 thao tác).
  await expect(page.getByText('Đã lưu')).toBeVisible();
  const elapsed = Date.now() - start;
  expect(elapsed, `capture ${elapsed}ms`).toBeLessThan(3000);

  // Xác minh DB (không tính giờ).
  const { data: items } = await admin
    .from('Item')
    .select('id,status,type')
    .eq('userId', uid)
    .eq('title', marker);
  expect(items?.length).toBe(1);
  expect(items![0].status).toBe('INBOX');

  const { count } = await admin
    .from('PromptRun')
    .select('id', { count: 'exact', head: true })
    .eq('userId', uid);
  expect(count ?? 0).toBe(0);
});

test('text trống → nút Lưu disabled', async ({ page }) => {
  await login(page);
  await page.keyboard.press('Control+k');
  const save = page.getByRole('button', { name: 'Lưu' });
  await expect(save).toBeDisabled();
  await page.getByPlaceholder('Ghi một điều…').fill('   ');
  await expect(save).toBeDisabled();
});

test('dán URL http(s) → chip LINK tự highlight', async ({ page }) => {
  await login(page);
  await page.keyboard.press('Control+k');
  await page.getByPlaceholder('Ghi một điều…').fill('https://example.com');
  await expect(page.getByRole('button', { name: 'Liên kết' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
