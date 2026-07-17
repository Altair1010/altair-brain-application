import { adminClient, purgeE2EUser, E2E_EMAIL, E2E_PASSWORD } from './fixtures';

// Dọn user test cũ (nếu còn) rồi tạo mới confirmed → login e2e chạy được.
export default async function globalSetup() {
  const admin = adminClient();
  await purgeE2EUser(admin);
  const { error } = await admin.auth.admin.createUser({
    email: E2E_EMAIL,
    password: E2E_PASSWORD,
    email_confirm: true,
  });
  if (error) throw new Error(`e2e global-setup createUser failed: ${error.message}`);
}
