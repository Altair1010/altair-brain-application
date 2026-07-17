// src/lib/repo/itemLink.ts — NGUỒN DUY NHẤT gọi prisma.itemLink.*.
import { prisma } from '@/lib/db';

export type LinkRow = { id: string; itemId: string; itemTitle: string; itemType: string };

export type CreateManualLinkArgs = { userId: string; sourceId: string; targetId: string };

/**
 * Tạo liên kết thủ công (source:'MANUAL', status:'ACCEPTED'), idempotent qua
 * @@unique([sourceId, targetId]).
 * - Guard tự-liên-kết.
 * - Verify cả source lẫn target thuộc về user & chưa xoá.
 */
export async function createManualLink(args: CreateManualLinkArgs): Promise<{ id: string }> {
  if (args.sourceId === args.targetId) throw new Error('không thể tự liên kết');

  const source = await prisma.item.findFirst({
    where: { id: args.sourceId, userId: args.userId, deletedAt: null },
    select: { id: true },
  });
  if (!source) throw new Error(`Item not found: ${args.sourceId}`);

  const target = await prisma.item.findFirst({
    where: { id: args.targetId, userId: args.userId, deletedAt: null },
    select: { id: true },
  });
  if (!target) throw new Error(`Item not found: ${args.targetId}`);

  const link = await prisma.itemLink.upsert({
    where: { sourceId_targetId: { sourceId: args.sourceId, targetId: args.targetId } },
    create: {
      userId: args.userId,
      sourceId: args.sourceId,
      targetId: args.targetId,
      source: 'MANUAL',
      status: 'ACCEPTED',
    },
    update: {},
    select: { id: true },
  });

  return { id: link.id };
}

/**
 * Liệt kê liên kết đi ra (outgoing) đã ACCEPTED của một Item (scoped userId).
 * Bỏ qua link mà target null / đã soft-delete.
 */
export async function listLinksForItem(
  itemId: string,
  userId: string,
): Promise<{ id: string; targetId: string; targetTitle: string; targetType: string }[]> {
  const rows = await prisma.itemLink.findMany({
    where: { sourceId: itemId, userId, status: 'ACCEPTED' },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      targetId: true,
      itemTarget: { select: { title: true, type: true, deletedAt: true } },
    },
  });

  return rows
    .filter((r) => r.itemTarget && r.itemTarget.deletedAt == null)
    .map((r) => ({
      id: r.id,
      targetId: r.targetId,
      targetTitle: r.itemTarget!.title,
      targetType: r.itemTarget!.type,
    }));
}

/**
 * Liệt kê liên kết đi vào (inbound) đã ACCEPTED tới itemId.
 * Bỏ qua link mà source đã soft-delete.
 */
export async function listLinksIn(
  itemId: string,
  userId: string,
): Promise<{ id: string; sourceId: string; sourceTitle: string; sourceType: string }[]> {
  const rows = await prisma.itemLink.findMany({
    where: { targetId: itemId, userId, status: 'ACCEPTED' },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      sourceId: true,
      itemSource: { select: { title: true, type: true, deletedAt: true } },
    },
  });

  return rows
    .filter((r) => r.itemSource && r.itemSource.deletedAt == null)
    .map((r) => ({
      id: r.id,
      sourceId: r.sourceId,
      sourceTitle: r.itemSource!.title,
      sourceType: r.itemSource!.type,
    }));
}

/**
 * Xóa cứng một ItemLink. Verify link thuộc về userId trước khi xóa.
 * Ném 'NOT_FOUND' nếu không tìm thấy hoặc không thuộc user.
 */
export async function deleteLink(linkId: string, userId: string): Promise<void> {
  const link = await prisma.itemLink.findFirst({
    where: { id: linkId, userId },
    select: { id: true },
  });
  if (!link) throw new Error('NOT_FOUND');

  await prisma.itemLink.delete({ where: { id: linkId } });
}
