import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Page } from '@playwright/test';

// Tài khoản test cố định cho e2e. Tạo confirmed ở global-setup, xoá ở global-teardown.
export const E2E_EMAIL = 'e2e@altair.test';
export const E2E_PASSWORD = 'password123';

// Đăng nhập qua UI (hard nav trong login page → chờ về '/'). Tái dùng cho mọi spec cần authed.
export async function login(page: Page): Promise<void> {
  await page.goto('/login');
  await page.getByPlaceholder('Email').fill(E2E_EMAIL);
  await page.getByPlaceholder('Mật khẩu').fill(E2E_PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await page.waitForURL('http://127.0.0.1:3000/');
}

export function adminClient(): SupabaseClient {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}

// Xoá user test (nếu có) + dữ liệu public của user đó. Không FK auth.users → public.*
// nên phải dọn thủ công để test idempotent và không chạm cap 5 tài khoản.
export async function purgeE2EUser(admin: SupabaseClient): Promise<void> {
  const { data } = await admin.auth.admin.listUsers();
  const existing = data?.users.find((u) => u.email === E2E_EMAIL);
  if (!existing) return;
  const uid = existing.id;
  for (const table of ['ItemSpace', 'ItemTag', 'Item', 'Space', 'Setting']) {
    await admin.from(table).delete().eq('userId', uid);
  }
  await admin.auth.admin.deleteUser(uid);
}
