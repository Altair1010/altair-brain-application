import { test, expect } from '@playwright/test';
import { login, adminClient, E2E_EMAIL } from './fixtures';
import type { SupabaseClient } from '@supabase/supabase-js';

// M11b — AI panel E2E: aiMode=OFF → ẩn hoàn toàn; aiMode=ON_DEMAND → AiPanel hiện trong ItemDetail.

async function e2eUserId(admin: SupabaseClient): Promise<string> {
  const { data } = await admin.auth.admin.listUsers();
  const u = data?.users.find((x) => x.email === E2E_EMAIL);
  if (!u) throw new Error('e2e user không tồn tại');
  return u.id;
}

async function setAiMode(admin: SupabaseClient, uid: string, mode: string) {
  await admin.from('Setting').update({ aiMode: mode }).eq('userId', uid);
}

function genId(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

async function seedItem(
  admin: SupabaseClient,
  uid: string,
  title: string,
): Promise<string> {
  const id = genId('itm');
  const now = new Date().toISOString();
  const { error } = await admin.from('Item').insert({
    id,
    userId: uid,
    type: 'NOTE',
    status: 'FILED',
    title,
    content: '',
    plainText: '',
    createdAt: now,
    updatedAt: now,
  });
  if (error) throw new Error(`seedItem lỗi: ${error.message}`);
  return id;
}

async function resetItems(admin: SupabaseClient, uid: string) {
  await admin.from('AiSuggestion').delete().eq('userId', uid);
  await admin.from('ItemLink').delete().eq('userId', uid);
  await admin.from('ItemVersion').delete().eq('userId', uid);
  await admin.from('ItemSpace').delete().eq('userId', uid);
  await admin.from('ItemTag').delete().eq('userId', uid);
  await admin.from('Item').delete().eq('userId', uid);
}

test.beforeEach(async () => {
  const admin = adminClient();
  const uid = await e2eUserId(admin);
  await resetItems(admin, uid);
  await setAiMode(admin, uid, 'ON_DEMAND');
});

test.afterAll(async () => {
  const admin = adminClient();
  const uid = await e2eUserId(admin);
  await resetItems(admin, uid);
  await setAiMode(admin, uid, 'ON_DEMAND');
});

test('aiMode=OFF → ai-panel vắng mặt trong ItemDetail', async ({ page }) => {
  const admin = adminClient();
  const uid = await e2eUserId(admin);
  await setAiMode(admin, uid, 'OFF');
  await seedItem(admin, uid, 'AI OFF Test Item');

  await login(page);
  await page.goto('/library');

  await page.getByTestId('library-row').filter({ hasText: 'AI OFF Test Item' }).click();
  await expect(page.locator('.ProseMirror')).toBeVisible();

  // Không có ai-panel
  await expect(page.getByTestId('ai-panel')).toHaveCount(0);
  // Không có bất kỳ ai-btn nào
  await expect(page.getByTestId('ai-btn-summarize')).toHaveCount(0);
});

test('aiMode=ON_DEMAND → ai-panel và ai-btn hiện trong ItemDetail', async ({ page }) => {
  const admin = adminClient();
  const uid = await e2eUserId(admin);
  await seedItem(admin, uid, 'AI ON Test Item');

  await login(page);
  await page.goto('/library');

  await page.getByTestId('library-row').filter({ hasText: 'AI ON Test Item' }).click();
  await expect(page.locator('.ProseMirror')).toBeVisible();

  // AiPanel hiện
  await expect(page.getByTestId('ai-panel')).toBeVisible();
  // Các nút AI hiện
  await expect(page.getByTestId('ai-btn-summarize')).toBeVisible();
  await expect(page.getByTestId('ai-btn-suggest_tags')).toBeVisible();
  await expect(page.getByTestId('ai-btn-suggest_links')).toBeVisible();
  await expect(page.getByTestId('ai-btn-suggest_space')).toBeVisible();
});
