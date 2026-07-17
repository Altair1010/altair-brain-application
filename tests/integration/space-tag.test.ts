// tests/integration/space-tag.test.ts — M6: Space & Tag invariants at the DB level.
// DIRECT_URL (postgres superuser) → RLS bypass, userId = uuid tùy ý.
import 'dotenv/config';
import { afterAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { createItem } from '../../src/lib/repo/item';
import { createSpace, assignSpace, deleteSpace } from '../../src/lib/repo/space';
import { addTag } from '../../src/lib/repo/tag';
import { normalizeTag } from '../../src/lib/normalize';

const TEST_USER_ID = '00000000-0000-0000-0000-000000000097';

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  }),
});

afterAll(async () => {
  await prisma.itemSpace.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.itemTag.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.tag.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.space.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.item.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.$disconnect();
});

describe('Space — item ở nhiều Space', () => {
  it('1 item gán vào 2 Space → 1 Item + 2 hàng ItemSpace', async () => {
    const { id: itemId } = await createItem({ userId: TEST_USER_ID, text: 'chi phí học tiếng' });
    const space1 = await createSpace({ userId: TEST_USER_ID, name: 'Space-Test-A' });
    const space2 = await createSpace({ userId: TEST_USER_ID, name: 'Space-Test-B' });

    await assignSpace({ userId: TEST_USER_ID, itemId, spaceId: space1.id });
    await assignSpace({ userId: TEST_USER_ID, itemId, spaceId: space2.id });

    const itemCount = await prisma.item.count({ where: { id: itemId } });
    const spaceRows = await prisma.itemSpace.count({ where: { itemId } });

    expect(itemCount).toBe(1);
    expect(spaceRows).toBe(2);
  });

  it('assignSpace idempotent — gán cùng Space 2 lần → vẫn 1 hàng ItemSpace', async () => {
    const { id: itemId } = await createItem({ userId: TEST_USER_ID, text: 'idempotent test' });
    const space = await createSpace({ userId: TEST_USER_ID, name: 'Space-Idem' });

    await assignSpace({ userId: TEST_USER_ID, itemId, spaceId: space.id });
    await assignSpace({ userId: TEST_USER_ID, itemId, spaceId: space.id });

    const spaceRows = await prisma.itemSpace.count({ where: { itemId, spaceId: space.id } });
    expect(spaceRows).toBe(1);
  });
});

describe('Space — xóa Space không xóa Item', () => {
  it('deleteSpace → ItemSpace cascade bị xóa, Item.deletedAt IS NULL', async () => {
    const { id: itemId } = await createItem({ userId: TEST_USER_ID, text: 'item tồn tại' });
    const space = await createSpace({ userId: TEST_USER_ID, name: 'Space-Del' });
    await assignSpace({ userId: TEST_USER_ID, itemId, spaceId: space.id });

    await deleteSpace(space.id, TEST_USER_ID);

    const itemSpaceRows = await prisma.itemSpace.count({ where: { spaceId: space.id } });
    const item = await prisma.item.findFirst({ where: { id: itemId } });

    expect(itemSpaceRows).toBe(0);
    expect(item).not.toBeNull();
    expect(item!.deletedAt).toBeNull();
  });
});

describe('Tag — normalizeTag', () => {
  it('normalizeTag("  AI Học  ") === "ai học"', () => {
    expect(normalizeTag('  AI Học  ')).toBe('ai học');
  });

  it('normalizeTag cắt tới 32 ký tự', () => {
    const long = 'a'.repeat(40);
    expect(normalizeTag(long)).toHaveLength(32);
  });

  it('normalizeTag strip leading #', () => {
    expect(normalizeTag('#tag')).toBe('tag');
  });
});

describe('Tag — dedup: tên trùng → tái dùng Tag.id', () => {
  it('addTag cùng tên 2 lần → 1 hàng Tag, 1 hàng ItemTag', async () => {
    const { id: itemId } = await createItem({ userId: TEST_USER_ID, text: 'dedup test' });

    const r1 = await addTag({ userId: TEST_USER_ID, itemId, name: '  AI Học  ' });
    const r2 = await addTag({ userId: TEST_USER_ID, itemId, name: 'AI Học' });

    expect(r1.tagId).toBe(r2.tagId);

    const tagCount = await prisma.tag.count({
      where: { userId: TEST_USER_ID, name: 'ai học' },
    });
    const itemTagCount = await prisma.itemTag.count({ where: { itemId, tagId: r1.tagId } });

    expect(tagCount).toBe(1);
    expect(itemTagCount).toBe(1);
  });
});
