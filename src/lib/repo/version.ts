// src/lib/repo/version.ts — tạo, đọc, khôi phục ItemVersion.
import { prisma } from '@/lib/db';
import type { PrismaClient } from '@prisma/client';
import type { AUTHOR_KINDS } from '@/lib/constants';

export type CreateVersionArgs = {
  itemId: string;
  userId: string;
  title: string;
  content: string;
  type: string;
  /** NOT NULL, non-empty — bắt buộc ở type level, không có default. */
  reason: string;
  authorKind: (typeof AUTHOR_KINDS)[number];
  aiRunId?: string;
};

/**
 * Chèn một ItemVersion qua Prisma transaction client.
 * Gọi từ bên trong prisma.$transaction — không tự mở transaction.
 */
export async function createVersion(
  tx: Parameters<Parameters<PrismaClient['$transaction']>[0]>[0],
  args: CreateVersionArgs,
): Promise<void> {
  await tx.itemVersion.create({
    data: {
      itemId: args.itemId,
      userId: args.userId,
      title: args.title,
      content: args.content,
      type: args.type,
      reason: args.reason,
      authorKind: args.authorKind,
      ...(args.aiRunId ? { aiRunId: args.aiRunId } : {}),
    },
  });
}

// ---------------------------------------------------------------------------
// Đọc / pruning
// ---------------------------------------------------------------------------

export type VersionSummary = {
  id: string;
  title: string;
  content: string;
  /** Alias content — ItemVersion không có cột plainText riêng. Dùng cho diff ở UI. */
  plainText: string;
  type: string;
  reason: string;
  authorKind: string;
  aiRunId: string | null;
  createdAt: Date;
};

/** Liệt kê version của Item (scoped userId), mới nhất trước. */
export async function listVersions(
  itemId: string,
  userId: string,
  limit = 50,
): Promise<VersionSummary[]> {
  const item = await prisma.item.findFirst({
    where: { id: itemId, userId, deletedAt: null },
    select: { id: true },
  });
  if (!item) throw new Error(`Item not found: ${itemId}`);

  const rows = await prisma.itemVersion.findMany({
    where: { itemId, userId },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: { id: true, title: true, content: true, type: true, reason: true, authorKind: true, aiRunId: true, createdAt: true },
  });

  return rows.map((r) => ({ ...r, plainText: r.content }));
}

/**
 * Xoá version cũ nhất (authorKind != 'AI_APPLIED') cho tới khi tổng ≤ 200.
 * Gọi sau mỗi createVersion (qua updateItem) và sau restoreVersion.
 */
export async function pruneVersions(itemId: string, userId: string): Promise<void> {
  const count = await prisma.itemVersion.count({ where: { itemId, userId } });
  if (count <= 200) return;

  const toDelete = count - 200;
  const candidates = await prisma.itemVersion.findMany({
    where: { itemId, userId, authorKind: { not: 'AI_APPLIED' } },
    orderBy: { createdAt: 'asc' },
    take: toDelete,
    select: { id: true },
  });

  if (candidates.length > 0) {
    await prisma.itemVersion.deleteMany({ where: { id: { in: candidates.map((c) => c.id) } } });
  }
}

/**
 * Khôi phục Item về nội dung của một version cụ thể.
 * - reason không được rỗng.
 * - Snapshot state hiện tại vào version mới (authorKind USER) rồi ghi nội dung cũ.
 * - Gọi pruneVersions sau transaction.
 * Implement inline (không gọi updateItem) để tránh circular dependency với item.ts.
 */
export async function restoreVersion(
  itemId: string,
  versionId: string,
  userId: string,
  reason: string,
): Promise<{ id: string }> {
  const trimmed = reason.trim();
  if (!trimmed) throw new Error('reason must not be empty');

  const old = await prisma.itemVersion.findFirst({
    where: { id: versionId, itemId, userId },
    select: { title: true, content: true, type: true },
  });
  if (!old) throw new Error(`Version not found: ${versionId}`);

  const current = await prisma.item.findFirst({
    where: { id: itemId, userId, deletedAt: null },
    select: { id: true, title: true, content: true, type: true },
  });
  if (!current) throw new Error(`Item not found: ${itemId}`);

  await prisma.$transaction(async (tx) => {
    // Snapshot state hiện tại trước khi khôi phục
    await createVersion(tx, {
      itemId,
      userId,
      title: current.title,
      content: current.content,
      type: current.type,
      reason: trimmed,
      authorKind: 'USER',
    });
    await tx.item.update({
      where: { id: itemId },
      data: {
        title: old.title,
        content: old.content,
        type: old.type,
        plainText: old.content,
      },
    });
  });

  await pruneVersions(itemId, userId);

  return { id: itemId };
}
