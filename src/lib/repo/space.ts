// src/lib/repo/space.ts — NGUỒN DUY NHẤT gọi prisma.space.* / prisma.itemSpace.*.
import { prisma } from '@/lib/db';
import { getItem } from '@/lib/repo/item';

export type SpaceSummary = { id: string; name: string; icon: string; color: string; sortOrder: number };

/** Liệt kê Space của user (scoped userId + deletedAt:null). */
export async function listSpaces(userId: string): Promise<SpaceSummary[]> {
  return prisma.space.findMany({
    where: { userId, deletedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    select: { id: true, name: true, icon: true, color: true, sortOrder: true },
  });
}

export type CreateSpaceArgs = { userId: string; name: string; color?: string; icon?: string };

/**
 * Tạo Space mới. Ném 'CONFLICT' nếu tên đã tồn tại (@@unique [userId,name]).
 * Caller (action layer) chuyển 'CONFLICT' → HTTP 409.
 */
export async function createSpace(args: CreateSpaceArgs): Promise<SpaceSummary> {
  const existing = await prisma.space.findFirst({
    where: { userId: args.userId, name: args.name, deletedAt: null },
    select: { id: true },
  });
  if (existing) throw new Error('CONFLICT');

  return prisma.space.create({
    data: {
      userId: args.userId,
      name: args.name,
      color: args.color ?? '#8A7BE0',
      icon: args.icon ?? 'folder',
    },
    select: { id: true, name: true, icon: true, color: true, sortOrder: true },
  });
}

export type UpdateSpaceArgs = {
  id: string;
  userId: string;
  patch: { name?: string; color?: string; icon?: string; sortOrder?: number };
};

/** Cập nhật Space. Ném 'NOT_FOUND' nếu không tìm thấy / không thuộc user. */
export async function updateSpace(args: UpdateSpaceArgs): Promise<SpaceSummary> {
  const space = await prisma.space.findFirst({
    where: { id: args.id, userId: args.userId, deletedAt: null },
    select: { id: true },
  });
  if (!space) throw new Error('NOT_FOUND');

  return prisma.space.update({
    where: { id: args.id },
    data: args.patch,
    select: { id: true, name: true, icon: true, color: true, sortOrder: true },
  });
}

/** Soft-delete Space + hard-delete mọi ItemSpace liên quan. Item KHÔNG bị chạm. */
export async function deleteSpace(id: string, userId: string): Promise<void> {
  const space = await prisma.space.findFirst({
    where: { id, userId, deletedAt: null },
    select: { id: true },
  });
  if (!space) throw new Error('NOT_FOUND');

  await prisma.$transaction([
    prisma.itemSpace.deleteMany({ where: { userId, spaceId: id } }),
    prisma.space.update({ where: { id }, data: { deletedAt: new Date() } }),
  ]);
}

export type AssignSpaceArgs = { userId: string; itemId: string; spaceId: string };

/**
 * Gán Item vào Space (idempotent qua @@unique([itemId,spaceId])).
 * Verify cả Item lẫn Space thuộc về user & chưa xoá; ném 'not found' nếu không.
 */
export async function assignSpace(args: AssignSpaceArgs): Promise<{ id: string }> {
  const item = await getItem(args.itemId, args.userId);
  if (!item) throw new Error(`Item not found: ${args.itemId}`);

  const space = await prisma.space.findFirst({
    where: { id: args.spaceId, userId: args.userId, deletedAt: null },
    select: { id: true },
  });
  if (!space) throw new Error(`Space not found: ${args.spaceId}`);

  await prisma.itemSpace.upsert({
    where: { itemId_spaceId: { itemId: args.itemId, spaceId: args.spaceId } },
    create: { userId: args.userId, itemId: args.itemId, spaceId: args.spaceId },
    update: {},
  });

  return { id: args.itemId };
}

/** Xoá Item ra khỏi Space (hard-delete hàng ItemSpace). Không ảnh hưởng Space hay Item. */
export async function removeItemFromSpace(
  itemId: string,
  spaceId: string,
  userId: string,
): Promise<void> {
  const item = await getItem(itemId, userId);
  if (!item) throw new Error(`Item not found: ${itemId}`);

  await prisma.itemSpace.deleteMany({ where: { userId, itemId, spaceId } });
}

export type SpaceItem = {
  id: string;
  type: string;
  title: string;
  status: string;
  createdAt: Date;
};

/** Liệt kê Items trong Space (cursor-paginated 50/page). */
export async function listItemsBySpace(
  spaceId: string,
  userId: string,
  opts?: { cursor?: string; limit?: number },
): Promise<{ items: SpaceItem[]; nextCursor: string | null }> {
  const limit = opts?.limit ?? 50;

  const rows = await prisma.item.findMany({
    where: {
      userId,
      deletedAt: null,
      spaces: { some: { spaceId } },
      ...(opts?.cursor ? { id: { lt: opts.cursor } } : {}),
    },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    select: { id: true, type: true, title: true, status: true, createdAt: true },
  });

  const hasMore = rows.length > limit;
  if (hasMore) rows.pop();
  return {
    items: rows,
    nextCursor: hasMore ? (rows[rows.length - 1]?.id ?? null) : null,
  };
}

// ---------------------------------------------------------------------------
// M12 Backup — dump helper (FULL dump, gồm cả soft-deleted)
// ---------------------------------------------------------------------------

/** Dump TẤT CẢ Space của user (kể cả soft-deleted) cho export. */
export function dumpSpaces(userId: string) {
  return prisma.space.findMany({ where: { userId }, orderBy: { id: 'asc' } });
}
