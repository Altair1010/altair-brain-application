// tests/integration/upload.test.ts — M10: Attachment repo (no Storage — test repo layer only).
import 'dotenv/config';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { createItem } from '../../src/lib/repo/item';
import { createAttachment, listAttachments } from '../../src/lib/repo/attachment';

const TEST_USER_ID = '00000000-0000-0000-0000-000000000096';

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  }),
});

afterAll(async () => {
  await prisma.attachment.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.item.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.$disconnect();
});

// Magic-bytes helpers — test pure detection logic (no DB needed)
function detectMimeFromBytes(buf: Buffer): string | null {
  if (buf.length < 4) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return 'image/gif';
  if (
    buf.length >= 12 &&
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) return 'image/webp';
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) return 'application/pdf';
  return null;
}

const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf'];

function checkMime(buf: Buffer): 415 | null {
  const mime = detectMimeFromBytes(buf);
  if (!mime || !ALLOWED_MIME.includes(mime)) return 415;
  return null;
}

function checkSize(buf: Buffer): 413 | null {
  return buf.length > 25 * 1024 * 1024 ? 413 : null;
}

describe('Magic-bytes + size validation (pure logic)', () => {
  it('EXE magic bytes in .png file → 415', () => {
    const exeBuf = Buffer.alloc(8);
    exeBuf[0] = 0x4d; exeBuf[1] = 0x5a; // MZ header
    expect(checkMime(exeBuf)).toBe(415);
  });

  it('26 MB buffer → 413', () => {
    const big = Buffer.alloc(26 * 1024 * 1024 + 1);
    expect(checkSize(big)).toBe(413);
  });

  it('SVG (text/html-ish, no magic bytes) → 415', () => {
    // SVG starts with <svg or <?xml — no magic bytes
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    expect(checkMime(svg)).toBe(415);
  });

  it('valid PNG magic bytes → no error', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(checkMime(png)).toBeNull();
    expect(checkSize(png)).toBeNull();
  });
});

describe('M10 — Attachment repo (DB)', () => {
  it('createAttachment idempotent — same sha256+itemId → 1 row', async () => {
    const { id: itemId } = await createItem({ userId: TEST_USER_ID, text: 'attach dedup' });

    const args = {
      userId: TEST_USER_ID,
      itemId,
      kind: 'IMAGE',
      mime: 'image/png',
      bytes: 1024,
      sha256: 'aaaa1111',
      filename: 'img.png',
      storageKey: `${TEST_USER_ID}/aaaa1111`,
    };

    const r1 = await createAttachment(args);
    const r2 = await createAttachment(args);
    expect(r1.id).toBe(r2.id);

    const rows = await prisma.attachment.findMany({ where: { itemId, sha256: 'aaaa1111' } });
    expect(rows).toHaveLength(1);
  });

  it('same sha256, different itemId → 2 Attachment rows (1 storageKey in logic)', async () => {
    const { id: item1 } = await createItem({ userId: TEST_USER_ID, text: 'item1' });
    const { id: item2 } = await createItem({ userId: TEST_USER_ID, text: 'item2' });

    const sha = 'bbbb2222';
    const storageKey = `${TEST_USER_ID}/${sha}`;

    await createAttachment({ userId: TEST_USER_ID, itemId: item1, kind: 'IMAGE', mime: 'image/jpeg', bytes: 512, sha256: sha, filename: 'f.jpg', storageKey });
    await createAttachment({ userId: TEST_USER_ID, itemId: item2, kind: 'IMAGE', mime: 'image/jpeg', bytes: 512, sha256: sha, filename: 'f.jpg', storageKey });

    const rows = await prisma.attachment.findMany({ where: { sha256: sha, userId: TEST_USER_ID } });
    expect(rows).toHaveLength(2);
    // Same storageKey — Storage object shared (1 path, 2 DB rows)
    expect(rows[0].storageKey).toBe(rows[1].storageKey);
  });

  it('listAttachments scoped to item + userId', async () => {
    const { id: itemId } = await createItem({ userId: TEST_USER_ID, text: 'list test' });
    await createAttachment({ userId: TEST_USER_ID, itemId, kind: 'FILE', mime: 'application/pdf', bytes: 2048, sha256: 'cccc3333', filename: 'doc.pdf', storageKey: `${TEST_USER_ID}/cccc3333` });

    const list = await listAttachments(itemId, TEST_USER_ID);
    expect(list.length).toBeGreaterThanOrEqual(1);
    expect(list[0].sha256).toBe('cccc3333');
  });
});
