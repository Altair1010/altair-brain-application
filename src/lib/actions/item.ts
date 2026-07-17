'use server';

import { createClient } from '@/lib/supabase/server';
import {
  createItem,
  convertType,
  updateItem,
  getItem,
  listInboxItems,
  listLibraryItems,
  searchItemsByTitle,
  setItemFlags,
  softDelete,
  restore,
  type InboxItem,
  type LibraryItem,
} from '@/lib/repo/item';
import { listSpaces, assignSpace } from '@/lib/repo/space';
import { addTag, listTags, removeTag } from '@/lib/repo/tag';
import { getSettingAiMode } from '@/lib/repo/setting';
import {
  createItemInput,
  convertTypeInput,
  updateItemInput,
  listInboxInput,
  listLibraryInput,
  searchItemsInput,
  setItemStatusInput,
  itemIdInput,
  assignSpaceInput,
  addTagInput,
  type CreateItemInput,
  type ConvertTypeInput,
  type UpdateItemInput,
  type ListInboxInput,
  type ListLibraryInput,
  type SetItemStatusInput,
  type ItemIdInput,
  type AssignSpaceInput,
  type AddTagInput,
} from '@/lib/validators/item';
import { removeTagFromItemInput, type RemoveTagFromItemInput } from '@/lib/validators/space';

// userId từ session; ném nếu chưa đăng nhập. Dùng chung cho mọi action.
async function requireUserId(): Promise<string> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Chưa đăng nhập');
  return user.id;
}

// Server Action: cổng ghi Item cho client. Zod ở biên → 400 (throw) nếu sai; userId lấy từ session
// (Supabase server client). Prisma bỏ qua RLS trên đường này nên repo tự scope theo userId.
// Quick Capture KHÔNG gọi AI, KHÔNG tạo PromptRun (bảo vệ S1).
export async function createItemAction(raw: CreateItemInput): Promise<{ id: string }> {
  const input = createItemInput.parse(raw); // ném ZodError nếu invalid (biên 400)
  const userId = await requireUserId();
  return createItem({ userId, type: input.type, text: input.text });
}

// Đổi type giữ nguyên id. EVENT thiếu startAt → Zod ném (400) trước khi chạm repo.
export async function convertTypeAction(raw: ConvertTypeInput): Promise<void> {
  const input = convertTypeInput.parse(raw);
  const userId = await requireUserId();
  const reason = `Đổi type ${input.fromType} → ${input.newType}`;
  await convertType({
    id: input.id,
    userId,
    newType: input.newType,
    reason,
    startAt: input.startAt,
    dueAt: input.dueAt,
  });
}

// Cập nhật nội dung → tạo 1 ItemVersion (authorKind USER).
export async function updateItemAction(raw: UpdateItemInput): Promise<void> {
  const input = updateItemInput.parse(raw);
  const userId = await requireUserId();
  await updateItem({
    id: input.id,
    userId,
    patch: input.patch,
    reason: input.reason,
    authorKind: 'USER',
  });
}

// --- M4 Inbox ---

export type ListInboxResult = {
  items: InboxItem[];
  nextCursor: string | null;
  /** aiMode để gate nút "Gợi ý sắp xếp" — kèm payload, tránh round-trip riêng. */
  aiMode: string;
};

// Đọc Inbox (cursor 50/page) + aiMode. Server Action → repo (Prisma scope userId).
export async function listInboxAction(raw: ListInboxInput = {}): Promise<ListInboxResult> {
  const input = listInboxInput.parse(raw);
  const userId = await requireUserId();
  const [page, aiMode] = await Promise.all([
    listInboxItems(userId, { cursor: input.cursor }),
    getSettingAiMode(userId),
  ]);
  return { ...page, aiMode };
}

// --- M5b Library ---

export type ListLibraryResult = {
  items: LibraryItem[];
  nextCursor: string | null;
};

// Đọc Library (cursor 50/page) với filter type/space/tag/status. Server Action → repo.
export async function listLibraryAction(
  raw: ListLibraryInput = {},
): Promise<ListLibraryResult> {
  const input = listLibraryInput.parse(raw);
  const userId = await requireUserId();
  return listLibraryItems(
    userId,
    { type: input.type, space: input.space, tag: input.tag, status: input.status },
    { cursor: input.cursor },
  );
}

// Autocomplete wiki-link: tìm Item theo title (q rỗng → item mới nhất).
export async function searchItemsAction(
  raw: { q?: string } = {},
): Promise<{ id: string; title: string; type: string }[]> {
  const input = searchItemsInput.parse(raw);
  const userId = await requireUserId();
  return searchItemsByTitle(userId, input.q);
}

// Đọc 1 Item cho editor (kèm content + plainText + spaces + tags).
export async function getItemAction(raw: ItemIdInput): Promise<{
  id: string;
  type: string;
  title: string;
  content: string;
  plainText: string;
  taskStatus: string | null;
  status: string;
  spaces: { spaceId: string; space: { id: string; name: string; color: string; icon: string } }[];
  tags: { tagId: string; tag: { id: string; name: string } }[];
} | null> {
  const input = itemIdInput.parse(raw);
  const userId = await requireUserId();
  const item = await getItem(input.id, userId);
  if (!item) return null;
  return {
    id: item.id,
    type: item.type,
    title: item.title,
    content: item.content,
    plainText: item.plainText,
    taskStatus: item.taskStatus,
    status: item.status,
    spaces: item.spaces as { spaceId: string; space: { id: string; name: string; color: string; icon: string } }[],
    tags: item.tags as { tagId: string; tag: { id: string; name: string } }[],
  };
}

export async function listTagsAction(): Promise<{ id: string; name: string }[]> {
  const userId = await requireUserId();
  return listTags(userId);
}

// Lưu trữ (ARCHIVED) / Xong với cái này (FILED). Metadata-only, KHÔNG tạo version.
export async function setItemStatusAction(raw: SetItemStatusInput): Promise<void> {
  const input = setItemStatusInput.parse(raw);
  const userId = await requireUserId();
  await setItemFlags({ id: input.id, userId, patch: { status: input.status } });
}

export async function softDeleteAction(raw: ItemIdInput): Promise<void> {
  const input = itemIdInput.parse(raw);
  const userId = await requireUserId();
  await softDelete({ id: input.id, userId });
}

export async function restoreAction(raw: ItemIdInput): Promise<void> {
  const input = itemIdInput.parse(raw);
  const userId = await requireUserId();
  await restore({ id: input.id, userId });
}

export async function listSpacesAction() {
  const userId = await requireUserId();
  return listSpaces(userId);
}

export async function assignSpaceAction(raw: AssignSpaceInput): Promise<void> {
  const input = assignSpaceInput.parse(raw);
  const userId = await requireUserId();
  await assignSpace({ userId, itemId: input.itemId, spaceId: input.spaceId });
}

export async function addTagAction(raw: AddTagInput): Promise<void> {
  const input = addTagInput.parse(raw);
  const userId = await requireUserId();
  await addTag({ userId, itemId: input.itemId, name: input.name });
}

export async function removeTagAction(raw: RemoveTagFromItemInput): Promise<void> {
  const input = removeTagFromItemInput.parse(raw);
  const userId = await requireUserId();
  await removeTag(input.itemId, input.tagId, userId);
}
