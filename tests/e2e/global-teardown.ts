import { adminClient, purgeE2EUser } from './fixtures';

// Xoá user test + dữ liệu để không chiếm chỗ trong cap 5 tài khoản.
export default async function globalTeardown() {
  await purgeE2EUser(adminClient());
}
