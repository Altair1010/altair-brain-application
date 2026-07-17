// src/lib/repo/item.ts — NGUỒN DUY NHẤT gọi prisma.item.*.
import { prisma } from '@/lib/db';
import { ITEM_TYPES, AUTHOR_KINDS, AI_LINK_CANDIDATES } from '@/lib/constants';
import { normalizeUrl, titleFrom } from '@/lib/normalize';
import { createVersion, pruneVersions } from '@/lib/repo/version';
import { startOfToday, endOfToday } from '@/lib/date';

type ItemType = (typeof ITEM_TYPES)[number];
type AuthorKind = (typeof AUTHOR_KINDS)[number];

// ---------------------------------------------------------------------------
// createItem
// ---------------------------------------------------------------------------

type CreateItemArgs = {
  userId: string;
  type?: (typeof ITEM_TYPES)[number];
  text: string;
};

/**
 * Tạo Item mới trong INBOX.
 * - type mặc định 'NOTE'
 * - Nếu type là 'LINK' thì url = normalizeUrl(text)
 * - KHÔNG tạo ItemVersion (lần tạo là nguồn gốc, không cần version)
 */
export async function createItem(args: CreateItemArgs): Promise<{ id: string }> {
  const type = args.type ?? 'NOTE';
  const title = titleFrom(args.text);
  const content = args.text;
  const plainText = args.text;

  const url = type === 'LINK' ? (normalizeUrl(args.text) ?? undefined) : undefined;

  const item = await prisma.$transaction(async (tx) => {
    return tx.item.create({
      data: {
        userId: args.userId,
        type,
        status: 'INBOX',
        title,
        content,
        plainText,
        ...(url !== undefined ? { url } : {}),
      },
      select: { id: true },
    });
  });

  return { id: item.id };
}

// ---------------------------------------------------------------------------
// M3 Slice C — updateItem / convertType / softDelete / restore / setItemFlags
// ---------------------------------------------------------------------------

/** Các field content của Item mà updateItem cho phép sửa. */
export type ItemPatch = Partial<{
  title: string;
  content: string;
  plainText: string;
  taskStatus: string | null;
  priority: string;
  dueAt: Date | null;
  startAt: Date | null;
  endAt: Date | null;
  allDay: boolean;
  url: string | null;
}>;

export type UpdateItemArgs = {
  id: string;
  userId: string;
  patch: ItemPatch;
  /** NOT NULL, non-empty — bắt buộc. */
  reason: string;
  authorKind: AuthorKind;
  /**
   * FORCE (mặc định) → luôn snapshot 1 ItemVersion (hành vi cũ).
   * AUTO → chỉ snapshot khi chưa có version nào, hoặc version mới nhất > 5 phút.
   */
  versionPolicy?: 'AUTO' | 'FORCE';
};

/** Ngưỡng gom autosave: không snapshot lại nếu version mới nhất còn trong 5 phút. */
const AUTO_SNAPSHOT_WINDOW_MS = 5 * 60 * 1000;

/**
 * Cập nhật Item. Snapshot state TRƯỚC khi update thành đúng 1 ItemVersion,
 * rồi mới ghi patch. Đọc scoped theo userId + deletedAt:null.
 */
export async function updateItem(args: UpdateItemArgs): Promise<{ id: string }> {
  const policy = args.versionPolicy ?? 'FORCE';

  const existing = await prisma.item.findFirst({
    where: { id: args.id, userId: args.userId, deletedAt: null },
    select: { id: true, title: true, content: true, type: true },
  });
  if (!existing) throw new Error(`Item not found: ${args.id}`);

  await prisma.$transaction(async (tx) => {
    let shouldSnapshot = true;
    if (policy === 'AUTO') {
      const latest = await tx.itemVersion.findFirst({
        where: { itemId: existing.id, userId: args.userId },
        orderBy: { createdAt: 'desc' },
        select: { createdAt: true },
      });
      shouldSnapshot =
        !latest || Date.now() - latest.createdAt.getTime() > AUTO_SNAPSHOT_WINDOW_MS;
    }

    if (shouldSnapshot) {
      // Version = ảnh chụp state TRƯỚC update.
      await createVersion(tx, {
        itemId: existing.id,
        userId: args.userId,
        title: existing.title,
        content: existing.content,
        type: existing.type,
        reason: args.reason,
        authorKind: args.authorKind,
      });
    }
    await tx.item.update({
      where: { id: existing.id },
      data: args.patch,
    });
  });

  await pruneVersions(existing.id, args.userId);

  return { id: existing.id };
}

export type ConvertTypeArgs = {
  id: string;
  userId: string;
  newType: ItemType;
  /** NOT NULL, non-empty — vd "Đổi type NOTE → TASK". */
  reason: string;
  startAt?: Date;
  dueAt?: Date;
};

/**
 * Đổi type IN-PLACE, giữ nguyên id (cấm delete+create). Ghi đúng 1 ItemVersion
 * (authorKind USER). Guard EVENT-thiếu-startAt chạy TRƯỚC khi mở transaction để
 * caller/Action trả 400 mà chưa ghi gì vào DB.
 */
export async function convertType(args: ConvertTypeArgs): Promise<{ id: string }> {
  // Guard trước mọi thao tác DB write.
  if (args.newType === 'EVENT' && !args.startAt) {
    throw new Error('convertType → EVENT requires startAt');
  }

  const existing = await prisma.item.findFirst({
    where: { id: args.id, userId: args.userId, deletedAt: null },
    select: {
      id: true,
      title: true,
      content: true,
      type: true,
      taskStatus: true,
      url: true,
    },
  });
  if (!existing) throw new Error(`Item not found: ${args.id}`);

  // Xây data theo field-rules.
  const data: {
    type: ItemType;
    taskStatus?: string | null;
    dueAt?: Date;
    startAt?: Date;
    content?: string;
  } = { type: args.newType };

  if (args.newType === 'TASK') {
    if (existing.taskStatus == null) data.taskStatus = 'TODO';
    if (args.dueAt) data.dueAt = args.dueAt;
  } else if (args.newType === 'EVENT') {
    data.startAt = args.startAt; // đã guard non-null ở trên
  } else if (args.newType === 'NOTE') {
    data.taskStatus = null;
    // LINK → NOTE: giữ url trong content để không mất.
    if (existing.type === 'LINK' && existing.url) {
      const hasUrl = existing.content.includes(existing.url);
      data.content = hasUrl
        ? existing.content
        : `${existing.content}${existing.content ? '\n' : ''}${existing.url}`;
    }
  } else if (args.newType === 'LINK') {
    // → LINK: không có rule đặc biệt cho slice này; chỉ đổi type.
  }

  await prisma.$transaction(async (tx) => {
    await createVersion(tx, {
      itemId: existing.id,
      userId: args.userId,
      title: existing.title,
      content: existing.content,
      type: existing.type,
      reason: args.reason,
      authorKind: 'USER',
    });
    await tx.item.update({
      where: { id: existing.id },
      data,
    });
  });

  return { id: existing.id };
}

export type SoftDeleteArgs = { id: string; userId: string };

/** Soft delete: set deletedAt = now(). KHÔNG tạo version. */
export async function softDelete(args: SoftDeleteArgs): Promise<{ id: string }> {
  const res = await prisma.item.updateMany({
    where: { id: args.id, userId: args.userId, deletedAt: null },
    data: { deletedAt: new Date() },
  });
  if (res.count === 0) throw new Error(`Item not found: ${args.id}`);
  return { id: args.id };
}

export type RestoreArgs = { id: string; userId: string };

/** Restore: set deletedAt = null. KHÔNG tạo version. */
export async function restore(args: RestoreArgs): Promise<{ id: string }> {
  const res = await prisma.item.updateMany({
    where: { id: args.id, userId: args.userId },
    data: { deletedAt: null },
  });
  if (res.count === 0) throw new Error(`Item not found: ${args.id}`);
  return { id: args.id };
}

export type ItemFlagsPatch = Partial<{
  pinned: boolean;
  favorite: boolean;
  status: string;
}>;

export type SetItemFlagsArgs = {
  id: string;
  userId: string;
  patch: ItemFlagsPatch;
};

/** Ghi metadata (pin/favorite/archive). KHÔNG tạo version. */
export async function setItemFlags(args: SetItemFlagsArgs): Promise<{ id: string }> {
  const res = await prisma.item.updateMany({
    where: { id: args.id, userId: args.userId, deletedAt: null },
    data: args.patch,
  });
  if (res.count === 0) throw new Error(`Item not found: ${args.id}`);
  return { id: args.id };
}

/** Đọc một Item (scoped userId + deletedAt:null). null nếu không tồn tại / đã xoá. */
export async function getItem(id: string, userId: string) {
  return prisma.item.findFirst({
    where: { id, userId, deletedAt: null },
    include: {
      spaces: { include: { space: { select: { id: true, name: true, color: true, icon: true } } } },
      tags: { include: { tag: { select: { id: true, name: true } } } },
    },
  });
}

// ---------------------------------------------------------------------------
// M4 Inbox — listInboxItems (cursor-paginated)
// ---------------------------------------------------------------------------

export type InboxItem = {
  id: string;
  type: string;
  title: string;
  status: string;
  createdAt: Date;
  spaces: { spaceId: string; name: string }[];
  tags: { tagId: string; name: string }[];
};

/**
 * Liệt kê Item trong INBOX (scoped userId + deletedAt:null).
 * - orderBy createdAt desc, id desc (stable tie-break).
 * - Cursor-paginated: fetch limit+1 để tính nextCursor (= id item cuối).
 * - Bỏ qua join rows mà Space đã soft-delete (Tag không có deletedAt).
 */
export async function listInboxItems(
  userId: string,
  opts?: { cursor?: string; limit?: number },
): Promise<{ items: InboxItem[]; nextCursor: string | null }> {
  const limit = opts?.limit ?? 50;

  const rows = await prisma.item.findMany({
    where: { userId, status: 'INBOX', deletedAt: null },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...(opts?.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
    select: {
      id: true,
      type: true,
      title: true,
      status: true,
      createdAt: true,
      spaces: {
        select: { spaceId: true, space: { select: { id: true, name: true, deletedAt: true } } },
      },
      tags: {
        select: { tagId: true, tag: { select: { id: true, name: true } } },
      },
    },
  });

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null;

  const items: InboxItem[] = page.map((r) => ({
    id: r.id,
    type: r.type,
    title: r.title,
    status: r.status,
    createdAt: r.createdAt,
    spaces: r.spaces
      .filter((s) => s.space && s.space.deletedAt == null)
      .map((s) => ({ spaceId: s.spaceId, name: s.space!.name })),
    tags: r.tags
      .filter((t) => t.tag != null)
      .map((t) => ({ tagId: t.tagId, name: t.tag!.name })),
  }));

  return { items, nextCursor };
}

// ---------------------------------------------------------------------------
// M5b Library — listLibraryItems / searchItemsByTitle / listTags
// ---------------------------------------------------------------------------

export type LibraryItem = {
  id: string;
  type: string;
  title: string;
  status: string;
  updatedAt: string; // ISO
};

export type LibraryFilter = {
  type?: string;
  space?: string;
  tag?: string;
  status?: string;
};

/**
 * Liệt kê Item cho Library (scoped userId + deletedAt:null).
 * - Lọc tuỳ chọn theo type / status / space (ItemSpace) / tag (ItemTag).
 * - orderBy updatedAt desc, id desc (stable tie-break).
 * - Cursor-paginated: fetch limit+1 để tính nextCursor (= id item cuối).
 */
export async function listLibraryItems(
  userId: string,
  filter: LibraryFilter,
  opts?: { cursor?: string; limit?: number },
): Promise<{ items: LibraryItem[]; nextCursor: string | null }> {
  const limit = opts?.limit ?? 50;

  const rows = await prisma.item.findMany({
    where: {
      userId,
      deletedAt: null,
      ...(filter.type ? { type: filter.type } : {}),
      ...(filter.status ? { status: filter.status } : {}),
      ...(filter.space ? { spaces: { some: { spaceId: filter.space } } } : {}),
      ...(filter.tag ? { tags: { some: { tagId: filter.tag } } } : {}),
    },
    orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    take: limit + 1,
    ...(opts?.cursor ? { cursor: { id: opts.cursor }, skip: 1 } : {}),
    select: { id: true, type: true, title: true, status: true, updatedAt: true },
  });

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? (page[page.length - 1]?.id ?? null) : null;

  const items: LibraryItem[] = page.map((r) => ({
    id: r.id,
    type: r.type,
    title: r.title,
    status: r.status,
    updatedAt: r.updatedAt.toISOString(),
  }));

  return { items, nextCursor };
}

// ---------------------------------------------------------------------------
// M11a AI — getItemForAi / listCandidateItems
// ---------------------------------------------------------------------------

export type ItemForAi = {
  id: string;
  content: string;
  plainText: string;
  title: string;
  type: string;
  spaces: { id: string; name: string }[];
  tags: { name: string }[];
};

/** Đọc item đầy đủ cho AI pipeline (scoped userId + deletedAt:null). null nếu không tồn tại. */
export async function getItemForAi(
  userId: string,
  itemId: string,
): Promise<ItemForAi | null> {
  const row = await prisma.item.findFirst({
    where: { id: itemId, userId, deletedAt: null },
    select: {
      id: true,
      content: true,
      plainText: true,
      title: true,
      type: true,
      spaces: {
        select: { space: { select: { id: true, name: true } } },
      },
      tags: {
        select: { tag: { select: { name: true } } },
      },
    },
  });
  if (!row) return null;
  return {
    id: row.id,
    content: row.content,
    plainText: row.plainText,
    title: row.title,
    type: row.type,
    spaces: row.spaces.map((s) => ({ id: s.space.id, name: s.space.name })),
    tags: row.tags.map((t) => ({ name: t.tag.name })),
  };
}

export type CandidateItem = {
  id: string;
  title: string;
  content: string;
};

/** Lấy danh sách ứng viên cho SUGGEST_LINKS (scoped userId, trừ excludeId). */
export async function listCandidateItems(
  userId: string,
  excludeId: string,
): Promise<CandidateItem[]> {
  const rows = await prisma.item.findMany({
    where: { userId, deletedAt: null, id: { not: excludeId } },
    orderBy: { updatedAt: 'desc' },
    take: AI_LINK_CANDIDATES,
    select: { id: true, title: true, content: true },
  });
  return rows;
}

/**
 * Tìm Item theo title (scoped userId + deletedAt:null) — dùng cho autocomplete wiki-link.
 * - q rỗng → trả `limit` item mới nhất.
 * - orderBy updatedAt desc.
 */
export async function searchItemsByTitle(
  userId: string,
  q: string,
  limit = 8,
): Promise<{ id: string; title: string; type: string }[]> {
  return prisma.item.findMany({
    where: {
      userId,
      deletedAt: null,
      ...(q ? { title: { contains: q, mode: 'insensitive' } } : {}),
    },
    orderBy: { updatedAt: 'desc' },
    take: limit,
    select: { id: true, title: true, type: true },
  });
}

// ---------------------------------------------------------------------------
// M12 T9 Home — listTodayItems / listPinnedItems / listRecentItems
// ---------------------------------------------------------------------------

/** Item đến hạn hôm nay (dueAt trong [startOfToday, endOfToday]) HOẶC tạo hôm nay; scoped userId + deletedAt:null. */
export async function listTodayItems(userId: string, now: Date = new Date()) {
  const start = startOfToday(now);
  const end = endOfToday(now);
  return prisma.item.findMany({
    where: {
      userId,
      deletedAt: null,
      OR: [
        { dueAt: { gte: start, lte: end } },
        { createdAt: { gte: start, lte: end } },
      ],
    },
    orderBy: [{ dueAt: 'asc' }, { createdAt: 'desc' }],
    take: 20,
  });
}

/** Item đã ghim (pinned=true); scoped userId + deletedAt:null. */
export async function listPinnedItems(userId: string) {
  return prisma.item.findMany({
    where: { userId, deletedAt: null, pinned: true },
    orderBy: { updatedAt: 'desc' },
    take: 20,
  });
}

/** Item cập nhật gần đây (loại status INBOX); scoped userId + deletedAt:null. */
export async function listRecentItems(userId: string) {
  return prisma.item.findMany({
    where: { userId, deletedAt: null, status: { not: 'INBOX' } },
    orderBy: { updatedAt: 'desc' },
    take: 10,
  });
}

// ---------------------------------------------------------------------------
// M12 Backup — dump helpers (FULL dump, gồm cả soft-deleted, no pagination)
// ---------------------------------------------------------------------------

/** Dump TẤT CẢ Item của user (kể cả soft-deleted) cho export. */
export function dumpItems(userId: string) {
  return prisma.item.findMany({ where: { userId }, orderBy: { id: 'asc' } });
}

/** Dump TẤT CẢ ItemSpace của user. */
export function dumpItemSpaces(userId: string) {
  return prisma.itemSpace.findMany({ where: { userId }, orderBy: { id: 'asc' } });
}

/** Dump TẤT CẢ ItemTag của user. */
export function dumpItemTags(userId: string) {
  return prisma.itemTag.findMany({ where: { userId }, orderBy: { id: 'asc' } });
}

/** Dump TẤT CẢ ItemLink của user. */
export function dumpItemLinks(userId: string) {
  return prisma.itemLink.findMany({ where: { userId }, orderBy: { id: 'asc' } });
}

/** Dump TẤT CẢ ItemVersion của user. */
export function dumpItemVersions(userId: string) {
  return prisma.itemVersion.findMany({ where: { userId }, orderBy: { id: 'asc' } });
}

/** Dump TẤT CẢ Attachment của user. */
export function dumpAttachments(userId: string) {
  return prisma.attachment.findMany({ where: { userId }, orderBy: { id: 'asc' } });
}
