'use server';

import { createClient } from '@/lib/supabase/server';
import {
  listSpaces,
  createSpace,
  updateSpace,
  deleteSpace,
  removeItemFromSpace,
  listItemsBySpace,
  type SpaceSummary,
  type SpaceItem,
} from '@/lib/repo/space';
import {
  createSpaceInput,
  updateSpaceInput,
  deleteSpaceInput,
  removeItemFromSpaceInput,
  listSpaceItemsInput,
  type CreateSpaceInput,
  type UpdateSpaceInput,
  type DeleteSpaceInput,
  type RemoveItemFromSpaceInput,
  type ListSpaceItemsInput,
} from '@/lib/validators/space';

async function requireUserId(): Promise<string> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Chưa đăng nhập');
  return user.id;
}

export async function listSpacesAction(): Promise<SpaceSummary[]> {
  const userId = await requireUserId();
  return listSpaces(userId);
}

export async function createSpaceAction(raw: CreateSpaceInput): Promise<SpaceSummary> {
  const input = createSpaceInput.parse(raw);
  const userId = await requireUserId();
  try {
    return await createSpace({ userId, ...input });
  } catch (err) {
    if (err instanceof Error && err.message === 'CONFLICT') {
      throw new Error('Tên Space đã tồn tại. Vui lòng chọn tên khác.');
    }
    throw err;
  }
}

export async function updateSpaceAction(raw: UpdateSpaceInput): Promise<SpaceSummary> {
  const input = updateSpaceInput.parse(raw);
  const userId = await requireUserId();
  return updateSpace({ id: input.id, userId, patch: input.patch });
}

export async function deleteSpaceAction(raw: DeleteSpaceInput): Promise<void> {
  const input = deleteSpaceInput.parse(raw);
  const userId = await requireUserId();
  await deleteSpace(input.id, userId);
}

export async function removeItemFromSpaceAction(
  raw: RemoveItemFromSpaceInput,
): Promise<void> {
  const input = removeItemFromSpaceInput.parse(raw);
  const userId = await requireUserId();
  await removeItemFromSpace(input.itemId, input.spaceId, userId);
}

export async function listSpaceItemsAction(
  raw: ListSpaceItemsInput,
): Promise<{ items: SpaceItem[]; nextCursor: string | null }> {
  const input = listSpaceItemsInput.parse(raw);
  const userId = await requireUserId();
  return listItemsBySpace(input.spaceId, userId, { cursor: input.cursor });
}
