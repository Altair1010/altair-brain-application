// tests/integration/backup.test.ts — M12: export/import/backup invariants.
// Real Prisma (DIRECT_URL bypasses RLS). No Anthropic/Storage calls (seed has no attachments).
import 'dotenv/config';
import fs from 'node:fs';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { ZipArchive } from 'archiver';
import unzipper from 'unzipper';

import { exportUser, importUser, listExports } from '../../src/lib/backup';
import { deleteAllForUser } from '../../src/lib/repo/backup-delete';

// UUID uniques cho file này (không đụng file test khác — file khác dùng ...097).
const TEST_USER_ID = '00000000-0000-0000-0000-0000000ba000'; // "ba" = backup A
const TEST_USER_ID_B = '00000000-0000-0000-0000-0000000ba00b';

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  }),
});

// --- helpers ---------------------------------------------------------------

/**
 * Seed 2 items (khác type) + 1 space + 1 tag gán 1 item + 1 itemVersion.
 * `suffix` phân biệt tên Space/Tag giữa các user để tránh đụng @@unique([userId,name])
 * khi import chéo tài khoản (test T2 scope isolation).
 */
async function seedUser(userId: string, suffix = 'A'): Promise<{ noteId: string; taskId: string }> {
  const note = await prisma.item.create({
    data: { userId, type: 'NOTE', status: 'INBOX', title: 'Note A', content: 'Note A', plainText: 'Note A' },
    select: { id: true },
  });
  const task = await prisma.item.create({
    data: { userId, type: 'TASK', status: 'INBOX', taskStatus: 'TODO', title: 'Task B', content: 'Task B', plainText: 'Task B' },
    select: { id: true },
  });
  const space = await prisma.space.create({ data: { userId, name: `Backup Space ${suffix}` }, select: { id: true } });
  await prisma.itemSpace.create({ data: { userId, itemId: note.id, spaceId: space.id } });
  const tag = await prisma.tag.create({ data: { userId, name: `backup-tag-${suffix.toLowerCase()}` }, select: { id: true } });
  await prisma.itemTag.create({ data: { userId, itemId: note.id, tagId: tag.id } });
  await prisma.itemVersion.create({
    data: { userId, itemId: note.id, title: 'Note A', content: 'Note A', type: 'NOTE', reason: 'seed', authorKind: 'USER' },
  });
  return { noteId: note.id, taskId: task.id };
}

/** Đọc data.json (parsed) từ 1 ZIP buffer. */
async function readDataJson(zipBuffer: Buffer): Promise<Record<string, unknown>> {
  const dir = await unzipper.Open.buffer(zipBuffer);
  const entry = dir.files.find((f) => f.path === 'data.json');
  if (!entry) throw new Error('data.json not found');
  const raw = await entry.buffer();
  return JSON.parse(raw.toString('utf8'));
}

/** Build 1 ZIP buffer chỉ chứa data.json (dùng cho test mutate/schemaVersion). */
function zipDataJson(dataObj: unknown): Promise<Buffer> {
  const archive = new ZipArchive({ zlib: { level: 9 } });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    archive.on('data', (c: Buffer) => chunks.push(c));
    archive.on('error', reject);
    archive.on('end', () => resolve(Buffer.concat(chunks)));
  });
  archive.append(Buffer.from(JSON.stringify(dataObj, null, 2), 'utf8'), { name: 'data.json' });
  return archive.finalize().then(() => done);
}

/** Xoá thư mục export local của user (dọn state giữa các test retention). */
function wipeExports(userId: string): void {
  const dir = `${process.cwd()}/.exports/${userId}`;
  fs.rmSync(dir, { recursive: true, force: true });
}

async function cleanUser(userId: string): Promise<void> {
  await deleteAllForUser(userId);
  await prisma.setting.deleteMany({ where: { userId } });
  wipeExports(userId);
}

// --- lifecycle -------------------------------------------------------------

beforeEach(async () => {
  await cleanUser(TEST_USER_ID);
  await cleanUser(TEST_USER_ID_B);
});

afterAll(async () => {
  await cleanUser(TEST_USER_ID);
  await cleanUser(TEST_USER_ID_B);
  await prisma.$disconnect();
});

// --- tests -----------------------------------------------------------------

describe('backup — M12', () => {
  it('T1: round-trip sha256 — export → delete → import → re-export cùng hash', async () => {
    await seedUser(TEST_USER_ID);

    const { filePath, sha256: sha256Before } = await exportUser(TEST_USER_ID);

    await deleteAllForUser(TEST_USER_ID);
    expect(await prisma.item.count({ where: { userId: TEST_USER_ID } })).toBe(0);

    const buffer = fs.readFileSync(filePath);
    await importUser(buffer, TEST_USER_ID);

    expect(await prisma.item.count({ where: { userId: TEST_USER_ID } })).toBe(2);

    const { sha256: sha256After } = await exportUser(TEST_USER_ID);
    expect(sha256After).toBe(sha256Before);
  });

  it('T2: scope isolation — import ép userId=B, KHÔNG tin userId trong file (=A)', async () => {
    // File backup chứa userId=A. importUser phải GHI ĐÈ userId=B, không tin field trong file.
    // (importAllForUser upsert theo primary key id → khi B "restore" 1 file, các row đó thuộc B.)
    const a = await seedUser(TEST_USER_ID, 'A');
    const b = await seedUser(TEST_USER_ID_B, 'B');

    const { filePath } = await exportUser(TEST_USER_ID);
    const parsedFile = await readDataJson(fs.readFileSync(filePath));
    // Xác nhận file KHAI userId = A (đây chính là field không được tin khi import).
    expect(parsedFile.userId).toBe(TEST_USER_ID);

    await importUser(fs.readFileSync(filePath), TEST_USER_ID_B);

    // INVARIANT bảo mật: mọi row từ file giờ thuộc B, KHÔNG có row nào thuộc A dù file khai userId=A.
    for (const id of [a.noteId, a.taskId]) {
      const row = await prisma.item.findFirst({ where: { id }, select: { userId: true } });
      expect(row?.userId).toBe(TEST_USER_ID_B);
    }

    // B giữ nguyên item gốc của mình (id khác A) + nhận 2 item từ file → 4 item, tất cả userId=B.
    expect(await prisma.item.findFirst({ where: { id: b.noteId, userId: TEST_USER_ID_B } })).not.toBeNull();
    expect(await prisma.item.findFirst({ where: { id: b.taskId, userId: TEST_USER_ID_B } })).not.toBeNull();
    expect(await prisma.item.count({ where: { userId: TEST_USER_ID_B } })).toBe(4);

    // Không một Item nào còn thuộc A (file khai userId=A đã bị bỏ qua hoàn toàn).
    expect(await prisma.item.count({ where: { userId: TEST_USER_ID } })).toBe(0);
  });

  it('T3: apiKey KHÔNG có trong data.json, hasApiKey cũng bị loại', async () => {
    await seedUser(TEST_USER_ID);
    await prisma.setting.upsert({
      where: { userId: TEST_USER_ID },
      update: { apiKey: 'sk-test-key', hasApiKey: true },
      create: { userId: TEST_USER_ID, apiKey: 'sk-test-key', hasApiKey: true },
    });

    const { filePath } = await exportUser(TEST_USER_ID);
    const parsed = await readDataJson(fs.readFileSync(filePath));
    const setting = parsed.setting as Record<string, unknown> | null;

    expect(setting).not.toBeNull();
    expect(setting).not.toHaveProperty('apiKey');
    // hasApiKey cũng bị loại ở export (key sống ở Supabase Secrets).
    expect(setting).not.toHaveProperty('hasApiKey');
  });

  it('T4: schemaVersion mismatch → import throw, DB không đổi', async () => {
    await seedUser(TEST_USER_ID);

    const { filePath } = await exportUser(TEST_USER_ID);
    const parsed = await readDataJson(fs.readFileSync(filePath));
    parsed.schemaVersion = 999;
    const mutatedZip = await zipDataJson(parsed);

    const countBefore = await prisma.item.count({ where: { userId: TEST_USER_ID } });
    await expect(importUser(mutatedZip, TEST_USER_ID)).rejects.toThrow();
    const countAfter = await prisma.item.count({ where: { userId: TEST_USER_ID } });

    expect(countAfter).toBe(countBefore);
  });

  it('T5: retention — 8 lần export → giữ tối đa 7, xoá bản cũ nhất', async () => {
    await seedUser(TEST_USER_ID);

    const fileNames: string[] = [];
    for (let i = 0; i < 8; i++) {
      const { filePath } = await exportUser(TEST_USER_ID);
      fileNames.push(filePath.split(/[\\/]/).pop()!);
    }

    const exports = await listExports(TEST_USER_ID);
    expect(exports.length).toBeLessThanOrEqual(7);

    // Bản export đầu tiên (cũ nhất) phải đã bị xoá.
    const oldest = fileNames[0];
    expect(exports.some((e) => e.fileName === oldest)).toBe(false);
  });

  it('T6: auto-export trước import — số bản export tăng', async () => {
    await seedUser(TEST_USER_ID);

    // 1 bản export ban đầu để có buffer hợp lệ import.
    const { filePath } = await exportUser(TEST_USER_ID);
    const zipBuffer = fs.readFileSync(filePath);

    const initialCount = (await listExports(TEST_USER_ID)).length;
    await importUser(zipBuffer, TEST_USER_ID);
    const afterCount = (await listExports(TEST_USER_ID)).length;

    expect(afterCount).toBeGreaterThan(initialCount);
  });
});
