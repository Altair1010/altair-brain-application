// tests/unit/item.test.ts — M3 Slice A: write-path foundation.
// Dùng DIRECT_URL (postgresql://...) để kết nối Postgres trực tiếp, bỏ qua pooler.
// RLS bị bypass vì kết nối bằng postgres superuser — userId là uuid tùy ý, không cần auth user thật.
import 'dotenv/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  createItem,
  convertType,
  setItemFlags,
  softDelete,
  getItem,
} from '../../src/lib/repo/item';
import { titleFrom } from '../../src/lib/normalize';
import { createId } from '@paralleldrive/cuid2';

// UUID cố định — không tạo auth user, chỉ cần giá trị uuid hợp lệ.
// RLS bypass ở prisma path nên insert thẳng được.
const TEST_USER_ID = '00000000-0000-0000-0000-000000000099';

// Client riêng cho test — không import @/lib/db vì đó là server-only.
const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  }),
});

// Track ids để cleanup
const createdIds: string[] = [];

afterAll(async () => {
  // Xoá theo userId để idempotent, kể cả khi test bị interrupt.
  // ItemTag/ItemVersion cascade khi xoá Item, nhưng Tag thì không -> xoá tường minh.
  await prisma.itemTag.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.itemVersion.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.item.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.tag.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.$disconnect();
});

describe('createItem (Slice A)', () => {
  it('tạo item với status INBOX, title từ dòng đầu, không tạo ItemVersion', async () => {
    const text = 'Hello world\nsecond line';
    const { id } = await createItem({ userId: TEST_USER_ID, text });
    createdIds.push(id);

    const item = await prisma.item.findUnique({ where: { id } });
    expect(item).not.toBeNull();
    expect(item!.status).toBe('INBOX');
    expect(item!.title).toBe('Hello world');
    expect(item!.plainText).toMatch(/^Hello world/);
    expect(item!.userId).toBe(TEST_USER_ID);

    const versionCount = await prisma.itemVersion.count({ where: { itemId: id } });
    expect(versionCount).toBe(0);
  });

  it('title bị cắt tại 120 ký tự cho dòng đầu dài', async () => {
    const longFirstLine = 'A'.repeat(200);
    const text = longFirstLine + '\nthis is second line';
    const { id } = await createItem({ userId: TEST_USER_ID, text });
    createdIds.push(id);

    const item = await prisma.item.findUnique({ where: { id } });
    expect(item!.title).toHaveLength(120);
    expect(item!.title).toBe('A'.repeat(120));

    // Xác nhận helper titleFrom cũng nhất quán
    expect(titleFrom(text)).toHaveLength(120);
  });

  it('type mặc định là NOTE', async () => {
    const { id } = await createItem({ userId: TEST_USER_ID, text: 'default type' });
    createdIds.push(id);
    const item = await prisma.item.findUnique({ where: { id } });
    expect(item!.type).toBe('NOTE');
  });

  it('type LINK: url được set từ text nếu là http/https URL hợp lệ', async () => {
    const { id } = await createItem({
      userId: TEST_USER_ID,
      type: 'LINK',
      text: 'https://example.com?utm_source=test&foo=bar',
    });
    createdIds.push(id);
    const item = await prisma.item.findUnique({ where: { id } });
    expect(item!.url).not.toBeNull();
    // utm_source phải bị strip
    expect(item!.url).not.toContain('utm_source');
    expect(item!.url).toContain('foo=bar');
  });
});

describe('convertType / flags / softDelete (Slice C)', () => {
  it('NOTE→TASK: giữ nguyên id, giữ ItemTag, +1 version, taskStatus=TODO', async () => {
    const { id } = await createItem({ userId: TEST_USER_ID, text: 'a note to convert' });
    createdIds.push(id);

    // Gắn 1 Tag trực tiếp qua prisma.
    const tag = await prisma.tag.create({
      data: { id: createId(), userId: TEST_USER_ID, name: `t-${Date.now()}` },
    });
    await prisma.itemTag.create({
      data: { id: createId(), userId: TEST_USER_ID, itemId: id, tagId: tag.id },
    });

    const before = await prisma.itemVersion.count({ where: { itemId: id } });
    expect(before).toBe(0);

    const res = await convertType({
      id,
      userId: TEST_USER_ID,
      newType: 'TASK',
      reason: 'Đổi type NOTE → TASK',
    });
    expect(res.id).toBe(id); // id không đổi

    const item = await prisma.item.findUnique({ where: { id } });
    expect(item!.type).toBe('TASK');
    expect(item!.taskStatus).toBe('TODO');

    const tagCount = await prisma.itemTag.count({ where: { itemId: id } });
    expect(tagCount).toBe(1); // ItemTag không mất

    const after = await prisma.itemVersion.count({ where: { itemId: id } });
    expect(after).toBe(1);
  });

  it('TASK(DONE)→NOTE: taskStatus=null, +1 version', async () => {
    const { id } = await createItem({
      userId: TEST_USER_ID,
      type: 'TASK',
      text: 'a done task',
    });
    createdIds.push(id);
    // Đặt taskStatus=DONE trực tiếp.
    await prisma.item.update({ where: { id }, data: { taskStatus: 'DONE' } });

    const before = await prisma.itemVersion.count({ where: { itemId: id } });

    await convertType({
      id,
      userId: TEST_USER_ID,
      newType: 'NOTE',
      reason: 'Đổi type TASK → NOTE',
    });

    const item = await prisma.item.findUnique({ where: { id } });
    expect(item!.type).toBe('NOTE');
    expect(item!.taskStatus).toBeNull();

    const after = await prisma.itemVersion.count({ where: { itemId: id } });
    expect(after).toBe(before + 1);
  });

  it('→EVENT thiếu startAt: throw, KHÔNG ghi Item/version', async () => {
    const { id } = await createItem({ userId: TEST_USER_ID, text: 'event candidate' });
    createdIds.push(id);

    const itemBefore = await prisma.item.findUnique({ where: { id } });
    const vBefore = await prisma.itemVersion.count({ where: { itemId: id } });

    await expect(
      convertType({
        id,
        userId: TEST_USER_ID,
        newType: 'EVENT',
        reason: 'Đổi type NOTE → EVENT',
      }),
    ).rejects.toThrow();

    const itemAfter = await prisma.item.findUnique({ where: { id } });
    const vAfter = await prisma.itemVersion.count({ where: { itemId: id } });
    // Không có ghi nào xảy ra: type vẫn NOTE, số version không đổi.
    expect(itemAfter!.type).toBe(itemBefore!.type);
    expect(itemAfter!.type).toBe('NOTE');
    expect(vAfter).toBe(vBefore);
  });

  it('setItemFlags pinned toggle: KHÔNG đổi số version', async () => {
    const { id } = await createItem({ userId: TEST_USER_ID, text: 'flag me' });
    createdIds.push(id);

    const before = await prisma.itemVersion.count({ where: { itemId: id } });

    await setItemFlags({ id, userId: TEST_USER_ID, patch: { pinned: true } });

    const item = await prisma.item.findUnique({ where: { id } });
    expect(item!.pinned).toBe(true);

    const after = await prisma.itemVersion.count({ where: { itemId: id } });
    expect(after).toBe(before);
  });

  it('softDelete: read (deletedAt:null) không trả về, nhưng row vẫn còn', async () => {
    const { id } = await createItem({ userId: TEST_USER_ID, text: 'delete me' });
    createdIds.push(id);

    await softDelete({ id, userId: TEST_USER_ID });

    // Repo read lọc deletedAt:null -> null.
    const viaRepo = await getItem(id, TEST_USER_ID);
    expect(viaRepo).toBeNull();

    // Row vẫn tồn tại trong DB (query raw theo id).
    const raw = await prisma.item.findUnique({ where: { id } });
    expect(raw).not.toBeNull();
    expect(raw!.deletedAt).not.toBeNull();
  });
});
