'use server';

import { createClient } from '@/lib/supabase/server';
import { listVersions, restoreVersion, type VersionSummary } from '@/lib/repo/version';
import { listVersionsInput, restoreVersionInput } from '@/lib/validators/version';

async function requireUserId(): Promise<string> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Chưa đăng nhập');
  return user.id;
}

export async function listVersionsAction(raw: unknown): Promise<VersionSummary[]> {
  const input = listVersionsInput.parse(raw);
  const userId = await requireUserId();
  return listVersions(input.itemId, userId);
}

export async function restoreVersionAction(raw: unknown): Promise<{ id: string }> {
  const input = restoreVersionInput.parse(raw);
  const userId = await requireUserId();
  return restoreVersion(input.itemId, input.versionId, userId, input.reason);
}
