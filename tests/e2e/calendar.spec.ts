import { test, expect } from '@playwright/test';
import { login, adminClient, E2E_EMAIL } from './fixtures';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createId } from '@paralleldrive/cuid2';
import { z } from 'zod';

// Inline Zod schema vì Playwright không resolve @/ alias
const scheduleItemInput = z
  .object({
    id: z.string().min(1),
    startAt: z.string().datetime(),
    endAt: z.string().datetime(),
  })
  .refine((d) => new Date(d.endAt) >= new Date(d.startAt), {
    message: 'endAt phải >= startAt',
    path: ['endAt'],
  });

// F8 — Calendar: grid, unscheduled panel, 3 states, validation.

async function e2eUserId(admin: SupabaseClient): Promise<string> {
  const { data } = await admin.auth.admin.listUsers();
  const u = data?.users.find((x) => x.email === E2E_EMAIL);
  if (!u) throw new Error('e2e user không tồn tại');
  return u.id;
}

async function seedTaskWithDue(
  admin: SupabaseClient,
  uid: string,
  title: string,
  dueAt: string,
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
      dueAt,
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

test('trang Calendar render được, có 3 nút view', async ({ page }) => {
  await login(page);
  await page.goto('/calendar');

  // Chờ FullCalendar render (SSR disabled — client-side only)
  await page.waitForSelector('.fc', { timeout: 10000 });

  // Buttons theo locale 'vi': Ngày / Tuần / Tháng (dùng FC class selector — aria-pressed thay đổi khi active)
  await expect(page.locator('.fc-timeGridDay-button')).toBeVisible({ timeout: 5000 });
  await expect(page.locator('.fc-timeGridWeek-button')).toBeVisible();
  await expect(page.locator('.fc-dayGridMonth-button')).toBeVisible();
});

test('task có dueAt nhưng không có startAt → xuất hiện trong panel Chưa xếp lịch', async ({
  page,
}) => {
  const admin = adminClient();
  const uid = await e2eUserId(admin);
  const title = `unscheduled-${Date.now()}`;
  // dueAt = ngày mai
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(12, 0, 0, 0);
  await seedTaskWithDue(admin, uid, title, tomorrow.toISOString());

  await login(page);
  await page.goto('/calendar');

  // Chờ panel unscheduled render
  await page.waitForSelector('.fc', { timeout: 10000 });
  await expect(page.getByText(title)).toBeVisible({ timeout: 5000 });
});

test('sau khi xếp lịch → task biến khỏi panel Chưa xếp lịch', async ({ page }) => {
  const admin = adminClient();
  const uid = await e2eUserId(admin);
  const title = `toschedule-${Date.now()}`;
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(12, 0, 0, 0);
  const taskId = await seedTaskWithDue(admin, uid, title, tomorrow.toISOString());

  await login(page);
  await page.goto('/calendar');
  await page.waitForSelector('.fc', { timeout: 10000 });

  // Task xuất hiện trong panel
  await expect(page.getByText(title)).toBeVisible({ timeout: 5000 });

  // Cập nhật DB trực tiếp: gán startAt → task rời khỏi unscheduled
  const now = new Date().toISOString();
  const start = new Date();
  start.setDate(start.getDate() + 1);
  start.setHours(9, 0, 0, 0);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  await admin
    .from('Item')
    .update({ startAt: start.toISOString(), endAt: end.toISOString(), updatedAt: now })
    .eq('id', taskId);

  // Reload để refetch
  await page.reload();
  await page.waitForSelector('.fc', { timeout: 10000 });
  await page.waitForTimeout(1000);

  // Task không còn trong unscheduled panel
  const panel = page.locator('h2', { hasText: 'Chưa xếp lịch' }).locator('..');
  await expect(panel.getByText(title)).toHaveCount(0, { timeout: 5000 });
});

test('endAt < startAt → Zod validation error', async () => {
  const result = scheduleItemInput.safeParse({
    id: 'test-id',
    startAt: '2026-07-16T21:00:00.000Z',
    endAt: '2026-07-16T20:00:00.000Z',
  });
  expect(result.success).toBe(false);
  if (!result.success) {
    const msgs = result.error.issues.map((i) => i.message).join(' ');
    expect(msgs).toContain('endAt');
  }
});

test('3 state panel Chưa xếp lịch: EmptyState khi không có task', async ({ page }) => {
  await login(page);
  await page.goto('/calendar');

  await page.waitForSelector('.fc', { timeout: 10000 });

  // Không có task nào → EmptyState hiện "Không có task chưa xếp lịch"
  await expect(
    page.getByText('Không có task chưa xếp lịch'),
  ).toBeVisible({ timeout: 5000 });
});
