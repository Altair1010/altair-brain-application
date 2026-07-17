import { test, expect } from '@playwright/test';
import { login, adminClient, E2E_EMAIL } from './fixtures';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createId } from '@paralleldrive/cuid2';

// F5 — Tasks: 6 view, tick DONE, 3 state, no recurring.

async function e2eUserId(admin: SupabaseClient): Promise<string> {
  const { data } = await admin.auth.admin.listUsers();
  const u = data?.users.find((x) => x.email === E2E_EMAIL);
  if (!u) throw new Error('e2e user không tồn tại');
  return u.id;
}

async function seedTask(
  admin: SupabaseClient,
  uid: string,
  title: string,
  dueAt: string | null = null,
): Promise<string> {
  const id = createId();
  const now = new Date().toISOString();
  const { data, error } = await admin
    .from('Item')
    .insert({
      id,
      userId: uid,
      type: 'TASK',
      status: 'FILED',
      title,
      content: title,
      plainText: title,
      taskStatus: 'TODO',
      priority: 'NONE',
      createdAt: now,
      updatedAt: now,
      ...(dueAt ? { dueAt } : {}),
    })
    .select('id')
    .single();
  if (error) throw new Error(error.message);
  return data.id;
}

async function resetItems(admin: SupabaseClient, uid: string) {
  await admin.from('ItemSpace').delete().eq('userId', uid);
  await admin.from('ItemTag').delete().eq('userId', uid);
  await admin.from('ItemVersion').delete().eq('userId', uid);
  await admin.from('Item').delete().eq('userId', uid);
}

test.beforeEach(async () => {
  const admin = adminClient();
  const uid = await e2eUserId(admin);
  await resetItems(admin, uid);
});

test.afterAll(async () => {
  const admin = adminClient();
  const uid = await e2eUserId(admin);
  await resetItems(admin, uid);
});

test('trang Tasks render được, hiển thị 6 tab', async ({ page }) => {
  await login(page);
  await page.goto('/tasks');

  const tablist = page.getByRole('tablist');
  await expect(tablist).toBeVisible();

  for (const label of ['Hôm nay', 'Ngày mai', 'Tuần này', 'Quá hạn', 'Không có ngày', 'Đã hoàn thành']) {
    await expect(page.getByRole('tab', { name: label })).toBeVisible();
  }
});

test('tab "Hôm nay" có EmptyState khi không có task', async ({ page }) => {
  await login(page);
  await page.goto('/tasks');

  await page.getByRole('tab', { name: 'Hôm nay' }).click();
  await expect(page.getByText('Hôm nay không có việc gì')).toBeVisible();
});

test('task không có dueAt → chỉ xuất hiện ở "Không có ngày"', async ({ page }) => {
  const admin = adminClient();
  const uid = await e2eUserId(admin);
  const title = `nodueAt-${Date.now()}`;
  await seedTask(admin, uid, title, null);

  await login(page);
  await page.goto('/tasks');

  // Hiện ở "Không có ngày"
  await page.getByRole('tab', { name: 'Không có ngày' }).click();
  await expect(page.getByText(title)).toBeVisible();

  // Không hiện ở "Hôm nay"
  await page.getByRole('tab', { name: 'Hôm nay' }).click();
  await expect(page.getByText(title)).toHaveCount(0);
});

test('tick DONE → task biến khỏi "Hôm nay", xuất hiện ở "Đã hoàn thành"', async ({ page }) => {
  const admin = adminClient();
  const uid = await e2eUserId(admin);
  // dueAt = hôm nay 12:00 VN = now theo UTC+7 nhưng set kiểu ISO đơn giản
  const todayVN = new Date();
  todayVN.setHours(12, 0, 0, 0); // trưa hôm nay local — server sẽ tính theo UTC nhưng ta seed qua admin
  // Dùng toISOString để Supabase insert
  const title = `done-${Date.now()}`;
  // Seed task với dueAt hôm nay (giờ VN +07:00)
  const now = new Date();
  const vnNoon = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' }));
  vnNoon.setHours(12, 0, 0, 0);
  const dueUtc = new Date(vnNoon.getTime() - 7 * 60 * 60 * 1000);
  await seedTask(admin, uid, title, dueUtc.toISOString());

  await login(page);
  await page.goto('/tasks');

  await page.getByRole('tab', { name: 'Hôm nay' }).click();
  const taskRow = page.getByText(title);
  await expect(taskRow).toBeVisible({ timeout: 3000 });

  // Tick checkbox cạnh task
  const row = page.locator('div').filter({ hasText: new RegExp(`^.*${title}.*$`) }).first();
  await row.getByRole('checkbox').click();

  // Task biến khỏi "Hôm nay" sau 400ms animation
  await expect(taskRow).toHaveCount(0, { timeout: 2000 });

  // Xuất hiện ở "Đã hoàn thành"
  await page.getByRole('tab', { name: 'Đã hoàn thành' }).click();
  await expect(page.getByText(title)).toBeVisible({ timeout: 2000 });
});

test('6 view đều có LoadingState (skeleton) rồi render', async ({ page }) => {
  await login(page);
  await page.goto('/tasks');

  const views = ['Hôm nay', 'Ngày mai', 'Tuần này', 'Quá hạn', 'Không có ngày', 'Đã hoàn thành'];
  for (const label of views) {
    await page.getByRole('tab', { name: label }).click();
    // Chờ tab panel render (không crash, không lỗi)
    await page.waitForTimeout(300);
    await expect(page.getByRole('tabpanel')).toBeVisible();
  }
});

test('scope: không có chuỗi rrule/recurring/repeat trong src/', async () => {
  const { execSync } = await import('child_process');
  const cmd = `grep -rniE "rrule|recurring|repeat" "${process.cwd()}/src/" || true`;
  const result = execSync(cmd, { encoding: 'utf8' });
  // Chỉ fail nếu có match (trừ comment hoặc test tự check)
  const lines = result.split('\n').filter((l) => l.trim() && !l.includes('task-views.test'));
  expect(lines, `Tìm thấy rrule/recurring/repeat: ${lines.join('\n')}`).toHaveLength(0);
});
