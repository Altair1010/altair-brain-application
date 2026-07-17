import { test, expect } from '@playwright/test';
import { E2E_EMAIL, E2E_PASSWORD } from './fixtures';

test('chưa đăng nhập → redirect /login', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
});

test('login → vào /; logout → về /login', async ({ page }) => {
  await page.goto('/login');
  await page.getByPlaceholder('Email').fill(E2E_EMAIL);
  await page.getByPlaceholder('Mật khẩu').fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();

  await expect(page).toHaveURL('http://127.0.0.1:3000/');

  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL(/\/login$/);
});
