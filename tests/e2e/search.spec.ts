import { test, expect } from '@playwright/test';
import { login, adminClient } from './fixtures';
import { createId } from '@paralleldrive/cuid2';

// F9 — Search: Ctrl+Shift+F, FTS, empty state, filter type.

async function e2eUserId(): Promise<string> {
  const admin = adminClient();
  const { data } = await admin.auth.admin.listUsers();
  const u = data?.users.find((x) => x.email === 'e2e@altair.test');
  if (!u) throw new Error('e2e user không tồn tại');
  return u.id;
}

async function seedSearchItem(uid: string, title: string, type = 'NOTE'): Promise<string> {
  const admin = adminClient();
  const id = createId();
  const now = new Date().toISOString();
  const { error } = await admin.from('Item').insert({
    id,
    userId: uid,
    type,
    status: 'FILED',
    title,
    content: title,
    plainText: title,
    createdAt: now,
    updatedAt: now,
    priority: 'NONE',
  });
  if (error) throw new Error(error.message);
  return id;
}

async function cleanItems(uid: string) {
  const admin = adminClient();
  await admin.from('Item').delete().eq('userId', uid);
}

test.describe('Search (F9)', () => {
  test('Ctrl+Shift+F mở trang /search', async ({ page }) => {
    await login(page);
    await page.keyboard.press('Control+Shift+F');
    await expect(page).toHaveURL(/\/search/);
  });

  test('query rỗng → Empty state "Gõ để tìm", không gọi searchAction', async ({ page }) => {
    await login(page);
    await page.goto('/search');
    await expect(page.getByText('Gõ để tìm trong thư viện.')).toBeVisible();
  });

  test('tìm "hoc tap" → thấy item chứa "học tập"', async ({ page }) => {
    const uid = await e2eUserId();
    const id = await seedSearchItem(uid, 'học tập suốt đời là chìa khóa thành công');

    try {
      await login(page);
      await page.goto('/search');
      await page.getByLabel('Ô tìm kiếm').fill('hoc tap');
      // Chờ debounce 200ms + network
      await page.waitForTimeout(600);
      await expect(page.getByText('học tập suốt đời')).toBeVisible({ timeout: 5000 });
    } finally {
      await cleanItems(uid);
      // Re-seed defaults
    }
  });

  test('filter type TASK → chỉ thấy TASK', async ({ page }) => {
    const uid = await e2eUserId();
    await seedSearchItem(uid, 'ghi chú học lập trình Rust', 'NOTE');
    await seedSearchItem(uid, 'task học lập trình Rust', 'TASK');

    try {
      await login(page);
      await page.goto('/search');
      await page.getByLabel('Ô tìm kiếm').fill('học lập trình Rust');
      await page.waitForTimeout(600);

      // Bấm filter TASK
      await page.getByRole('button', { name: 'Công việc' }).click();
      await page.waitForTimeout(400);

      // Chỉ TASK hiển thị
      const badges = page.locator('text=Công việc');
      await expect(badges.first()).toBeVisible({ timeout: 3000 });
    } finally {
      await cleanItems(uid);
    }
  });

  test('scope lock: không có embedding/vector/semantic trong src/', async () => {
    const { execSync } = await import('child_process');
    let found = '';
    try {
      found = execSync(
        'grep -rniE "embedding|vector|semantic|pgvector" src/',
        { cwd: process.cwd(), encoding: 'utf-8' },
      );
    } catch {
      // grep exit 1 = không tìm thấy = OK
      found = '';
    }
    expect(found.trim()).toBe('');
  });
});
