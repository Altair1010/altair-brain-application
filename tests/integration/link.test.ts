// tests/integration/link.test.ts — M10: ItemLink invariants.
import 'dotenv/config';
import { afterAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { createId } from '@paralleldrive/cuid2';
import { createItem } from '../../src/lib/repo/item';
import { createManualLink, listLinksForItem, listLinksIn, deleteLink } from '../../src/lib/repo/itemLink';

const TEST_USER_ID = '00000000-0000-0000-0000-000000000097';

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  }),
});

afterAll(async () => {
  await prisma.itemLink.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.item.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.$disconnect();
});

describe('M10 — ItemLink', () => {
  it('self-link ném lỗi ở repo layer', async () => {
    const { id } = await createItem({ userId: TEST_USER_ID, text: 'self' });
    await expect(createManualLink({ userId: TEST_USER_ID, sourceId: id, targetId: id }))
      .rejects.toThrow('không thể tự liên kết');
  });

  it('DB CHECK itemlink_no_self từ chối raw insert self-link', async () => {
    const { id } = await createItem({ userId: TEST_USER_ID, text: 'self raw' });
    await expect(
      prisma.itemLink.create({
        data: {
          id: createId(),
          userId: TEST_USER_ID,
          sourceId: id,
          targetId: id,
          source: 'MANUAL',
          status: 'ACCEPTED',
        },
      }),
    ).rejects.toThrow();
  });

  it('duplicate link → idempotent, cùng id trả về', async () => {
    const { id: a } = await createItem({ userId: TEST_USER_ID, text: 'a' });
    const { id: b } = await createItem({ userId: TEST_USER_ID, text: 'b' });

    const r1 = await createManualLink({ userId: TEST_USER_ID, sourceId: a, targetId: b });
    const r2 = await createManualLink({ userId: TEST_USER_ID, sourceId: a, targetId: b });
    expect(r1.id).toBe(r2.id);

    const rows = await prisma.itemLink.findMany({ where: { sourceId: a, targetId: b } });
    expect(rows).toHaveLength(1);
  });

  it('listLinksIn trả về items liên kết TỚI target', async () => {
    const { id: src } = await createItem({ userId: TEST_USER_ID, text: 'src' });
    const { id: tgt } = await createItem({ userId: TEST_USER_ID, text: 'tgt' });
    await createManualLink({ userId: TEST_USER_ID, sourceId: src, targetId: tgt });

    const inbound = await listLinksIn(tgt, TEST_USER_ID);
    expect(inbound.some((l) => l.sourceId === src)).toBe(true);
  });

  it('deleteLink xóa row; list tiếp theo rỗng; deleteLink sai userId ném NOT_FOUND', async () => {
    const { id: x } = await createItem({ userId: TEST_USER_ID, text: 'x' });
    const { id: y } = await createItem({ userId: TEST_USER_ID, text: 'y' });
    const { id: linkId } = await createManualLink({ userId: TEST_USER_ID, sourceId: x, targetId: y });

    await deleteLink(linkId, TEST_USER_ID);
    const afterLinks = await listLinksForItem(x, TEST_USER_ID);
    expect(afterLinks.find((l) => l.id === linkId)).toBeUndefined();

    // deleteLink với userId sai → NOT_FOUND
    const { id: x2 } = await createItem({ userId: TEST_USER_ID, text: 'x2' });
    const { id: y2 } = await createItem({ userId: TEST_USER_ID, text: 'y2' });
    const { id: l2 } = await createManualLink({ userId: TEST_USER_ID, sourceId: x2, targetId: y2 });
    const WRONG_USER = '00000000-0000-0000-0000-000000000099';
    await expect(deleteLink(l2, WRONG_USER)).rejects.toThrow('NOT_FOUND');
  });
});
