'use server';

import { createClient } from '@/lib/supabase/server';
import {
  exportUser,
  importUser,
  listExports,
  type ExportMeta,
} from '@/lib/backup';
import { deleteAllForUser } from '@/lib/repo/backup-delete';

async function requireUserId(): Promise<string> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Chưa đăng nhập');
  return user.id;
}

export async function exportUserAction(): Promise<{
  ok: true;
  filePath: string;
  sha256: string;
}> {
  const userId = await requireUserId();
  const { filePath, sha256 } = await exportUser(userId);
  return { ok: true, filePath, sha256 };
}

export async function importUserAction(
  formData: FormData,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const userId = await requireUserId();
  const file = formData.get('file');
  if (!(file instanceof Blob)) {
    return { ok: false, error: 'Không tìm thấy file backup' };
  }
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    await importUser(buffer, userId);
    return { ok: true };
  } catch (err) {
    const error =
      err instanceof Error ? err.message : 'File backup không hợp lệ';
    return { ok: false, error };
  }
}

export async function listExportsAction(): Promise<ExportMeta[]> {
  const userId = await requireUserId();
  return listExports(userId);
}

export async function resetUserAction({
  confirmName,
}: {
  confirmName: string;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Chưa đăng nhập');

  // Xác nhận SERVER-SIDE: không tin boolean từ client.
  if (confirmName !== user.email) {
    return { ok: false, error: 'Tên xác nhận không khớp' };
  }

  // Snapshot an toàn trước khi xoá.
  await exportUser(user.id);
  await deleteAllForUser(user.id);
  return { ok: true };
}
