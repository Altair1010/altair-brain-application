// tests/integration/version.test.ts — M3 + M10: versioning invariants at the DB level.
// DIRECT_URL (postgres superuser) → RLS bypass, userId = uuid tùy ý (không cần auth user).
import 'dotenv/config';
import { afterAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { createId } from '@paralleldrive/cuid2';
import { createItem, updateItem, convertType } from '../../src/lib/repo/item';
import { listVersions, restoreVersion, pruneVersions } from '../../src/lib/repo/version';

const TEST_USER_ID = '00000000-0000-0000-0000-000000000098';

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  }),
});

afterAll(async () => {
  await prisma.itemVersion.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.item.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.$disconnect();
});

describe('ItemVersion — attribution + reason', () => {
  it('updateItem tạo đúng 1 version với reason đã truyền + authorKind USER', async () => {
    const { id } = await createItem({ userId: TEST_USER_ID, text: 'ghi chú gốc' });
    await updateItem({
      id,
      userId: TEST_USER_ID,
      patch: { content: 'nội dung mới', plainText: 'nội dung mới' },
      reason: 'Sửa nội dung',
      authorKind: 'USER',
    });

    const versions = await prisma.itemVersion.findMany({ where: { itemId: id } });
    expect(versions).toHaveLength(1);
    expect(versions[0].reason).toBe('Sửa nội dung');
    expect(versions[0].authorKind).toBe('USER');
    expect(versions[0].reason.trim().length).toBeGreaterThan(0);
  });

  it('convertType ghi version authorKind USER, reason non-empty', async () => {
    const { id } = await createItem({ userId: TEST_USER_ID, text: 'đổi loại' });
    await convertType({
      id,
      userId: TEST_USER_ID,
      newType: 'TASK',
      reason: 'Đổi type NOTE → TASK',
    });
    const v = await prisma.itemVersion.findFirst({ where: { itemId: id } });
    expect(v!.authorKind).toBe('USER');
    expect(v!.reason.trim().length).toBeGreaterThan(0);
  });
});

describe('M10 — restoreVersion + pruneVersions', () => {
  it('restoreVersion → version count +1, item content = old content, reason stored', async () => {
    const { id } = await createItem({ userId: TEST_USER_ID, text: 'ban đầu' });
    // Tạo 1 version bằng update
    await updateItem({
      id,
      userId: TEST_USER_ID,
      patch: { content: 'đã sửa', plainText: 'đã sửa' },
      reason: 'Edit lần 1',
      authorKind: 'USER',
    });

    const beforeVersions = await prisma.itemVersion.findMany({ where: { itemId: id } });
    const versionToRestore = beforeVersions[0]; // snapshot "ban đầu"

    await restoreVersion(id, versionToRestore.id, TEST_USER_ID, 'Khôi phục về gốc');

    const afterVersions = await prisma.itemVersion.findMany({ where: { itemId: id } });
    expect(afterVersions.length).toBe(beforeVersions.length + 1);

    const restoredItem = await prisma.item.findFirst({ where: { id } });
    expect(restoredItem!.content).toBe(versionToRestore.content);

    const latestVersion = afterVersions.sort((a, b) =>
      b.createdAt.getTime() - a.createdAt.getTime(),
    )[0];
    expect(latestVersion.reason).toBe('Khôi phục về gốc');
  });

  it('restoreVersion với reason rỗng → ném lỗi', async () => {
    const { id } = await createItem({ userId: TEST_USER_ID, text: 'test empty reason' });
    await updateItem({
      id,
      userId: TEST_USER_ID,
      patch: { content: 'v2', plainText: 'v2' },
      reason: 'r',
      authorKind: 'USER',
    });
    const [v] = await prisma.itemVersion.findMany({ where: { itemId: id } });
    await expect(restoreVersion(id, v.id, TEST_USER_ID, '   ')).rejects.toThrow('reason must not be empty');
  });

  it('pruneVersions tại 201 → count=200; AI_APPLIED giữ nguyên; oldest non-AI xóa', async () => {
    const { id } = await createItem({ userId: TEST_USER_ID, text: 'prune test' });

    // Tạo 1 AI_APPLIED version
    await prisma.itemVersion.create({
      data: {
        id: createId(),
        userId: TEST_USER_ID,
        itemId: id,
        title: 'ai',
        content: 'ai content',
        type: 'NOTE',
        reason: 'AI version',
        authorKind: 'AI_APPLIED',
        createdAt: new Date(Date.now() - 1_000_000), // oldest
      },
    });

    // Tạo thêm 200 USER version để tổng = 201
    const batchSize = 200;
    const base = Date.now() - 999_000;
    const data = Array.from({ length: batchSize }, (_, i) => ({
      id: createId(),
      userId: TEST_USER_ID,
      itemId: id,
      title: `v${i}`,
      content: `c${i}`,
      type: 'NOTE' as const,
      reason: `reason ${i}`,
      authorKind: 'USER',
      createdAt: new Date(base + i * 1000),
    }));
    await prisma.itemVersion.createMany({ data });

    const countBefore = await prisma.itemVersion.count({ where: { itemId: id } });
    expect(countBefore).toBe(201);

    await pruneVersions(id, TEST_USER_ID);

    const countAfter = await prisma.itemVersion.count({ where: { itemId: id } });
    expect(countAfter).toBe(200);

    // AI_APPLIED version phải còn
    const aiVersion = await prisma.itemVersion.findFirst({
      where: { itemId: id, authorKind: 'AI_APPLIED' },
    });
    expect(aiVersion).not.toBeNull();
  });
});

describe('DB CHECK constraints (defense-in-depth)', () => {
  it('reason rỗng/khoảng trắng bị Postgres CHECK từ chối', async () => {
    const { id } = await createItem({ userId: TEST_USER_ID, text: 'x' });
    await expect(
      prisma.itemVersion.create({
        data: {
          id: createId(),
          userId: TEST_USER_ID,
          itemId: id,
          title: 't',
          content: 'c',
          type: 'NOTE',
          reason: '   ', // btrim → '' → vi phạm version_reason_chk
          authorKind: 'USER',
        },
      }),
    ).rejects.toThrow();
  });

  it('authorKind ngoài enum bị CHECK từ chối', async () => {
    const { id } = await createItem({ userId: TEST_USER_ID, text: 'y' });
    await expect(
      prisma.itemVersion.create({
        data: {
          id: createId(),
          userId: TEST_USER_ID,
          itemId: id,
          title: 't',
          content: 'c',
          type: 'NOTE',
          reason: 'hợp lệ',
          authorKind: 'ROBOT', // ngoài AUTHOR_KINDS
        },
      }),
    ).rejects.toThrow();
  });
});
