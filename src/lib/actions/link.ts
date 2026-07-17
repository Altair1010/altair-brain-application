'use server';

import { createClient } from '@/lib/supabase/server';
import { createManualLink, listLinksForItem, listLinksIn, deleteLink } from '@/lib/repo/itemLink';
import { createManualLinkInput, type CreateManualLinkInput } from '@/lib/validators/link';
import { itemIdInput, type ItemIdInput } from '@/lib/validators/item';

// userId từ session; ném nếu chưa đăng nhập. Prisma bỏ qua RLS → repo tự scope userId.
async function requireUserId(): Promise<string> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Chưa đăng nhập');
  return user.id;
}

// Tạo liên kết thủ công (wiki-link). Idempotent qua @@unique([sourceId,targetId]).
export async function createManualLinkAction(
  raw: CreateManualLinkInput,
): Promise<{ id: string }> {
  const input = createManualLinkInput.parse(raw);
  const userId = await requireUserId();
  return createManualLink({ userId, sourceId: input.sourceId, targetId: input.targetId });
}

// Liệt kê liên kết đi ra đã ACCEPTED của một Item.
export async function listLinksAction(
  raw: ItemIdInput,
): Promise<{ id: string; targetId: string; targetTitle: string; targetType: string }[]> {
  const input = itemIdInput.parse(raw);
  const userId = await requireUserId();
  return listLinksForItem(input.id, userId);
}

// Liệt kê liên kết đi vào (inbound) đã ACCEPTED tới một Item.
export async function listLinksInAction(
  raw: ItemIdInput,
): Promise<{ id: string; sourceId: string; sourceTitle: string; sourceType: string }[]> {
  const input = itemIdInput.parse(raw);
  const userId = await requireUserId();
  return listLinksIn(input.id, userId);
}

// Xóa cứng một ItemLink. Ném 'NOT_FOUND' nếu không tìm thấy / không thuộc user.
export async function deleteLinkAction(raw: { id: string }): Promise<void> {
  const id = String(raw?.id ?? '').trim();
  if (!id) throw new Error('id is required');
  const userId = await requireUserId();
  return deleteLink(id, userId);
}
