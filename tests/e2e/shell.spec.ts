import { test, expect } from '@playwright/test';
import { login } from './fixtures';

// 8 route hợp lệ (đúng NAV_TABS). Phase-2 route phải 404.
const ROUTES = ['/', '/inbox', '/library', '/tasks', '/calendar', '/spaces', '/search', '/settings'];
const PHASE2 = ['/projects', '/goals', '/graph', '/finance'];

test('8 route authed trả 200 và thấy sidebar', async ({ page }) => {
  await login(page);
  for (const path of ROUTES) {
    const res = await page.goto(path);
    expect(res?.status(), `status ${path}`).toBe(200);
    await expect(
      page.getByRole('navigation', { name: 'Điều hướng chính' }),
    ).toBeVisible();
  }
});

test('route Phase-2 trả 404', async ({ page }) => {
  await login(page);
  for (const path of PHASE2) {
    const res = await page.goto(path);
    expect(res?.status(), `status ${path}`).toBe(404);
  }
});
