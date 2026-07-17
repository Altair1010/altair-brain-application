import { test, expect } from '@playwright/test';
import { login, adminClient, E2E_EMAIL } from './fixtures';
import type { SupabaseClient } from '@supabase/supabase-js';

// F14 — Settings: render sections, cập nhật + persist, theme toggle, API key không rò rỉ ở
// response, showResurface phản chiếu ở home, export, reset guard. Toàn native input / plain
// button / aria-pressed toggle → testable (không đụng base-ui overlay).

async function e2eUserId(admin: SupabaseClient): Promise<string> {
  const { data } = await admin.auth.admin.listUsers();
  const u = data?.users.find((x) => x.email === E2E_EMAIL);
  if (!u) throw new Error('e2e user không tồn tại');
  return u.id;
}

// Đưa Setting về mặc định đã biết trước mỗi test → độc lập, không phụ thuộc test trước.
async function resetSetting(admin: SupabaseClient, uid: string) {
  await admin
    .from('Setting')
    .update({
      aiMode: 'ON_DEMAND',
      aiModel: 'claude-3-5-sonnet-latest',
      theme: 'LIGHT',
      showResurface: false,
      apiKey: null,
      hasApiKey: false,
    })
    .eq('userId', uid);
}

test.beforeEach(async () => {
  const admin = adminClient();
  const uid = await e2eUserId(admin);
  await resetSetting(admin, uid);
});

test.afterAll(async () => {
  const admin = adminClient();
  const uid = await e2eUserId(admin);
  await resetSetting(admin, uid);
});

// Chờ trang settings rời khỏi LoadingState: heading "Cài đặt" luôn hiện, còn section
// "Tài khoản" chỉ render sau khi query xong.
async function gotoSettings(page: import('@playwright/test').Page) {
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Cài đặt' })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Tài khoản' }),
  ).toBeVisible();
}

test('Test 1: render đủ 5 section + email + không spinner toàn trang', async ({
  page,
}) => {
  await login(page);
  await gotoSettings(page);

  await expect(page.getByText(E2E_EMAIL)).toBeVisible();

  for (const name of ['Tài khoản', 'AI', 'Giao diện', 'Dữ liệu', 'Reset toàn bộ dữ liệu']) {
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
  }

  // LoadingState skeleton (container aria-busy) không được còn → không spinner toàn trang.
  await expect(page.locator('[aria-busy]')).toHaveCount(0);
});

test('Test 2: cập nhật aiModel → toast "Đã lưu" → persist qua reload', async ({
  page,
}) => {
  await login(page);
  await gotoSettings(page);

  const modelInput = page.locator('#aiModel');
  await modelInput.fill('claude-sonnet-4-5');
  await modelInput.blur();

  await expect(page.getByText('Đã lưu')).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Tài khoản' })).toBeVisible();
  await expect(page.locator('#aiModel')).toHaveValue('claude-sonnet-4-5');
});

test('Test 3: theme toggle đổi class html + lưu', async ({ page }) => {
  await login(page);
  await gotoSettings(page);

  const dark = page.getByRole('button', { name: 'Tối' });
  const light = page.getByRole('button', { name: 'Sáng' });
  const html = page.locator('html');

  // Không assume trạng thái khởi đầu (browser cache dark class từ session trước).
  // Luôn click Tối → kiểm dark class → click Sáng → kiểm không còn dark.
  await dark.click();
  await expect(html).toHaveClass(/dark/);
  await expect(dark).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Đã lưu')).toBeVisible();

  await light.click();
  await expect(html).not.toHaveClass(/dark/);
});

test('Test 4: API key không bao giờ nằm trong response body', async ({
  page,
}) => {
  const secret = 'sk-test-key-12345';
  const bodies: string[] = [];

  // Thu mọi response same-origin (Server Actions POST + navigation) để soi rò rỉ.
  page.on('response', async (res) => {
    try {
      const url = res.url();
      if (!url.startsWith('http://127.0.0.1:3000')) return;
      const ct = res.headers()['content-type'] ?? '';
      if (ct.includes('image') || ct.includes('font')) return;
      bodies.push(await res.text());
    } catch {
      // response body có thể không đọc được (redirect, đã tiêu thụ) → bỏ qua.
    }
  });

  await login(page);
  await gotoSettings(page);

  // apiKeyEncrypted=null ở beforeEach → hiện input password.
  const keyInput = page.getByPlaceholder('sk-ant-...');
  await expect(keyInput).toBeVisible();
  await keyInput.fill(secret);
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();

  // Sau lưu: input biến mất, chỉ báo "Đã cấu hình ✓" hiện.
  await expect(page.getByText('Đã cấu hình ✓')).toBeVisible();
  await expect(page.getByPlaceholder('sk-ant-...')).toHaveCount(0);

  // Không response nào chứa raw key. Chỉ check secret value, không check tên field
  // (hasApiKey là field hợp lệ và chứa substring "apiKey" → false positive).
  for (const body of bodies) {
    expect(body).not.toContain(secret);
    // Không field "apiKey" riêng biệt (tránh match "hasApiKey").
    expect(body).not.toMatch(/"apiKey"\s*:/);
  }
});

test('Test 5: showResurface toggle phản chiếu section "Nhắc lại" ở home', async ({
  page,
}) => {
  await login(page);
  await gotoSettings(page);

  const resurface = page.getByRole('checkbox', { name: 'Nhắc lại' });

  // Bật ON.
  await resurface.click();
  await expect(page.getByText('Đã lưu')).toBeVisible();

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Trang chủ' })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Nhắc lại' }),
  ).toBeVisible();

  // Tắt OFF.
  await gotoSettings(page);
  await page.getByRole('checkbox', { name: 'Nhắc lại' }).click();
  await expect(page.getByText('Đã lưu')).toBeVisible();

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Trang chủ' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Nhắc lại' })).toHaveCount(0);
});

test('Test 6: xuất dữ liệu → toast + xuất hiện trong danh sách backup local', async ({
  page,
}) => {
  await login(page);
  await gotoSettings(page);

  await page.getByRole('button', { name: 'Xuất dữ liệu' }).click();

  // Export là Server Action → không tải file; báo toast "Đã xuất: ..." rồi thêm vào list.
  await expect(page.getByText(/Đã xuất:/)).toBeVisible({ timeout: 15_000 });

  // Danh sách "Bản sao lưu local" có ít nhất 1 mục (.zip).
  await expect(page.locator('li').filter({ hasText: '.zip' }).first()).toBeVisible();
});

test('Test 7: reset guard — tên xác nhận sai ⇒ nút Reset disabled', async ({
  page,
}) => {
  await login(page);
  await gotoSettings(page);

  const confirmInput = page.getByPlaceholder('Nhập email xác nhận');
  const resetBtn = page.getByRole('button', { name: 'Reset', exact: true });

  // Sai tên → disabled.
  await confirmInput.fill('wrong@example.com');
  await expect(resetBtn).toBeDisabled();

  // KHÔNG thực hiện reset thật. Xác minh thêm: đúng email → nút mở khoá (guard đúng chiều).
  await confirmInput.fill(E2E_EMAIL);
  await expect(resetBtn).toBeEnabled();

  // Trả input về rỗng để tránh vô tình bấm ở bước sau.
  await confirmInput.fill('');
  await expect(resetBtn).toBeDisabled();
});
