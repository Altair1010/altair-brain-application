// src/lib/repo/tag.ts — NGUỒN DUY NHẤT gọi prisma.tag.* / prisma.itemTag.*.
import { prisma } from '@/lib/db';
import { normalizeTag } from '@/lib/normalize';
import { getItem } from '@/lib/repo/item';

/** Liệt kê Tag của user (scoped userId). Tag không có deletedAt. */
export async function listTags(userId: string): Promise<{ id: string; name: string }[]> {
  return prisma.tag.findMany({
    where: { userId },
    orderBy: { name: 'asc' },
    select: { id: true, name: true },
  });
}

/** Xoá tag ra khỏi Item (hard-delete hàng ItemTag). Không xoá Tag (có thể dùng bởi item khác). */
export async function removeTag(itemId: string, tagId: string, userId: string): Promise<void> {
  const item = await getItem(itemId, userId);
  if (!item) throw new Error(`Item not found: ${itemId}`);
  await prisma.itemTag.deleteMany({ where: { userId, itemId, tagId } });
}

export type AddTagArgs = { userId: string; itemId: string; name: string };

/**
 * Thêm tag vào Item (idempotent).
 * - normalizeTag(name); ném nếu rỗng.
 * - Verify Item thuộc về user & chưa xoá.
 * - Upsert Tag qua @@unique([userId,name]) → tagId.
 * - Upsert ItemTag qua @@unique([itemId,tagId]).
 */
export async function addTag(args: AddTagArgs): Promise<{ id: string; tagId: string }> {
  const name = normalizeTag(args.name);
  if (!name) throw new Error('Tag name is empty after normalization');

  const item = await getItem(args.itemId, args.userId);
  if (!item) throw new Error(`Item not found: ${args.itemId}`);

  const tag = await prisma.tag.upsert({
    where: { userId_name: { userId: args.userId, name } },
    create: { userId: args.userId, name },
    update: {},
    select: { id: true },
  });

  await prisma.itemTag.upsert({
    where: { itemId_tagId: { itemId: args.itemId, tagId: tag.id } },
    create: { userId: args.userId, itemId: args.itemId, tagId: tag.id },
    update: {},
  });

  return { id: args.itemId, tagId: tag.id };
}

// ---------------------------------------------------------------------------
// M12 Backup — dump helper (FULL dump)
// ---------------------------------------------------------------------------

/** Dump TẤT CẢ Tag của user cho export. */
export function dumpTags(userId: string) {
  return prisma.tag.findMany({ where: { userId }, orderBy: { id: 'asc' } });
}
