// src/lib/repo/attachment.ts — NGUỒN DUY NHẤT gọi prisma.attachment.*.
import { prisma } from '@/lib/db';

export type CreateAttachmentArgs = {
  userId: string;
  itemId: string;
  kind: string; // IMAGE | FILE
  mime: string;
  bytes: number;
  sha256: string;
  filename: string;
  storageKey: string;
};

export type AttachmentRow = {
  id: string;
  kind: string;
  mime: string;
  bytes: number;
  filename: string;
  storageKey: string;
  sha256: string;
  createdAt: Date;
};

/**
 * Tạo Attachment (idempotent qua @@unique([itemId, sha256])).
 * Nếu cùng file đã gán cho item này rồi → trả row hiện có.
 */
export async function createAttachment(args: CreateAttachmentArgs): Promise<{ id: string }> {
  const row = await prisma.attachment.upsert({
    where: { itemId_sha256: { itemId: args.itemId, sha256: args.sha256 } },
    create: {
      userId: args.userId,
      itemId: args.itemId,
      kind: args.kind,
      mime: args.mime,
      bytes: args.bytes,
      sha256: args.sha256,
      filename: args.filename,
      storageKey: args.storageKey,
    },
    update: {},
    select: { id: true },
  });

  return { id: row.id };
}

/** Liệt kê Attachment của Item (scoped userId qua item.userId). Mới nhất trước. */
export async function listAttachments(itemId: string, userId: string): Promise<AttachmentRow[]> {
  const item = await prisma.item.findFirst({
    where: { id: itemId, userId, deletedAt: null },
    select: { id: true },
  });
  if (!item) throw new Error(`Item not found: ${itemId}`);

  return prisma.attachment.findMany({
    where: { itemId },
    orderBy: { createdAt: 'desc' },
    select: { id: true, kind: true, mime: true, bytes: true, filename: true, storageKey: true, sha256: true, createdAt: true },
  });
}

export type OrphanedKey = { sha256: string; storageKey: string };

/**
 * Trả về Attachment của userId thuộc Item đã soft-delete (item.deletedAt IS NOT NULL).
 * Cascade onDelete chỉ kích hoạt khi hard-delete Item — soft-delete không xóa Attachment.
 * gc-uploads.ts dùng list này để xóa khỏi Supabase Storage và sau đó deleteMany chính các rows này.
 */
export async function listOrphanedStorageKeys(userId: string): Promise<OrphanedKey[]> {
  const rows = await prisma.attachment.findMany({
    where: {
      userId,
      item: { deletedAt: { not: null } },
    },
    select: { sha256: true, storageKey: true },
  });

  return rows;
}
