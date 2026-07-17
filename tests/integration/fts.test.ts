// tests/integration/fts.test.ts — M9: Postgres FTS invariants.
// DIRECT_URL bypass RLS, userId = uuid tùy ý.
import 'dotenv/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { createItem, updateItem } from '../../src/lib/repo/item';
import { searchItems } from '../../src/lib/repo/search';

const TEST_USER_A = '00000000-0000-0000-0000-000000000098';
const TEST_USER_B = '00000000-0000-0000-0000-000000000096';

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  }),
});

afterAll(async () => {
  await prisma.item.deleteMany({ where: { userId: { in: [TEST_USER_A, TEST_USER_B] } } });
  await prisma.$disconnect();
});

describe('FTS — Postgres full-text search', () => {
  it('sửa item → search từ khoá mới → tìm thấy ngay (trigger FTS)', async () => {
    const { id } = await createItem({ userId: TEST_USER_A, text: 'ghi chú ban đầu' });

    // Cập nhật nội dung mới — trigger item_tsv_trg cập nhật tsv
    await updateItem({
      id,
      userId: TEST_USER_A,
      patch: { plainText: 'knowledge graph embedding retrieval', title: 'knowledge graph' },
      reason: 'test update',
      authorKind: 'USER',
    });

    const results = await searchItems(TEST_USER_A, {
      query: 'knowledge graph',
      types: [],
      spaceIds: [],
      tagIds: [],
      sort: 'relevance',
    });

    expect(results.some((r) => r.id === id)).toBe(true);
  });

  it('soft-delete item → không còn trong kết quả search', async () => {
    const { id } = await createItem({ userId: TEST_USER_A, text: 'bí kíp võ công tuyệt đỉnh' });

    const before = await searchItems(TEST_USER_A, {
      query: 'võ công tuyệt đỉnh',
      types: [],
      spaceIds: [],
      tagIds: [],
      sort: 'relevance',
    });
    expect(before.some((r) => r.id === id)).toBe(true);

    // Soft delete
    await prisma.item.update({ where: { id }, data: { deletedAt: new Date() } });

    const after = await searchItems(TEST_USER_A, {
      query: 'võ công tuyệt đỉnh',
      types: [],
      spaceIds: [],
      tagIds: [],
      sort: 'relevance',
    });
    expect(after.some((r) => r.id === id)).toBe(false);
  });

  it('unaccent: "hoc tap" tìm được "học tập"', async () => {
    const { id } = await createItem({ userId: TEST_USER_A, text: 'học tập suốt đời' });
    // Trigger cập nhật tsv khi insert → cần chờ trigger
    // Postgres trigger là synchronous nên không cần chờ

    const results = await searchItems(TEST_USER_A, {
      query: 'hoc tap',
      types: [],
      spaceIds: [],
      tagIds: [],
      sort: 'relevance',
    });
    expect(results.some((r) => r.id === id)).toBe(true);
  });

  it('cross-user: user A không thấy item của user B', async () => {
    const { id } = await createItem({ userId: TEST_USER_B, text: 'bí mật của user B riêng tư' });

    const results = await searchItems(TEST_USER_A, {
      query: 'bí mật user B',
      types: [],
      spaceIds: [],
      tagIds: [],
      sort: 'relevance',
    });
    expect(results.some((r) => r.id === id)).toBe(false);
  });
});
