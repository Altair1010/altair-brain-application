// src/lib/repo/backup-import.ts — upsert toàn bộ backup vào DB, scoped userId.
// Ở trong repo/ để tuân ESLint no-restricted-imports (@/lib/db chỉ ở repo/).
import { prisma } from '@/lib/db';
import type { BackupData } from '@/lib/validators/backup';

type Row = Record<string, unknown>;

/** Các field DateTime theo model — ISO string trong data.json → Date khi upsert. */
const DATE_FIELDS: Record<string, string[]> = {
  item: ['dueAt', 'startAt', 'endAt', 'createdAt', 'updatedAt', 'deletedAt'],
  space: ['createdAt', 'updatedAt', 'deletedAt'],
  tag: ['createdAt'],
  itemSpace: ['createdAt'],
  itemTag: ['createdAt'],
  itemLink: ['createdAt'],
  itemVersion: ['createdAt'],
  attachment: ['createdAt'],
  aiSuggestion: ['decidedAt', 'createdAt'],
  promptRun: ['createdAt'],
  setting: ['createdAt', 'updatedAt'],
};

/** Coerce ISO string date fields → Date; ép userId về current user. */
function normalizeRow(model: string, row: Row, userId: string): Row {
  const out: Row = { ...row, userId };
  for (const f of DATE_FIELDS[model] ?? []) {
    const v = out[f];
    if (typeof v === 'string') out[f] = new Date(v);
  }
  return out;
}

/**
 * Upsert toàn bộ backup cho user hiện tại. Ghi đè userId (không tin userId trong file).
 * Thứ tự tôn trọng FK: Setting → Space → Tag → Item → ItemSpace → ItemTag →
 * PromptRun → ItemVersion → ItemLink → Attachment → AiSuggestion.
 * (PromptRun trước ItemVersion/ItemLink/AiSuggestion vì aiRunId trỏ tới PromptRun.)
 * apiKey KHÔNG BAO GIỜ ghi (đã loại ở export; guard lại ở đây).
 */
export async function importAllForUser(data: BackupData, userId: string): Promise<void> {
  if (data.setting) {
    const s = normalizeRow('setting', data.setting, userId);
    delete s.apiKey;
    delete s.hasApiKey;
    await prisma.setting.upsert({
      where: { userId },
      update: s,
      create: s as never,
    });
  }

  const bulk = async (
    model: string,
    rows: Row[],
    upsert: (r: Row) => Promise<unknown>,
  ) => {
    for (const raw of rows) {
      await upsert(normalizeRow(model, raw, userId));
    }
  };

  await bulk('space', data.spaces, (r) =>
    prisma.space.upsert({ where: { id: r.id as string }, update: r, create: r as never }));
  await bulk('tag', data.tags, (r) =>
    prisma.tag.upsert({ where: { id: r.id as string }, update: r, create: r as never }));
  await bulk('item', data.items, (r) =>
    prisma.item.upsert({ where: { id: r.id as string }, update: r, create: r as never }));
  await bulk('itemSpace', data.itemSpaces, (r) =>
    prisma.itemSpace.upsert({ where: { id: r.id as string }, update: r, create: r as never }));
  await bulk('itemTag', data.itemTags, (r) =>
    prisma.itemTag.upsert({ where: { id: r.id as string }, update: r, create: r as never }));
  await bulk('promptRun', data.promptRuns, (r) =>
    prisma.promptRun.upsert({ where: { id: r.id as string }, update: r, create: r as never }));
  await bulk('itemVersion', data.itemVersions, (r) =>
    prisma.itemVersion.upsert({ where: { id: r.id as string }, update: r, create: r as never }));
  await bulk('itemLink', data.itemLinks, (r) =>
    prisma.itemLink.upsert({ where: { id: r.id as string }, update: r, create: r as never }));
  await bulk('attachment', data.attachments, (r) =>
    prisma.attachment.upsert({ where: { id: r.id as string }, update: r, create: r as never }));
  await bulk('aiSuggestion', data.aiSuggestions, (r) =>
    prisma.aiSuggestion.upsert({ where: { id: r.id as string }, update: r, create: r as never }));
}
