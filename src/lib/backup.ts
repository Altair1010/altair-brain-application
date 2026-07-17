import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { ZipArchive } from 'archiver';
import unzipper from 'unzipper';

import { SCHEMA_VERSION, BACKUP_KEEP } from '@/lib/constants';
import { createServiceClient } from '@/lib/supabase/service';
import { backupDataSchema } from '@/lib/validators/backup';
import { importAllForUser } from '@/lib/repo/backup-import';
import {
  dumpItems,
  dumpItemSpaces,
  dumpItemTags,
  dumpItemLinks,
  dumpItemVersions,
  dumpAttachments,
} from '@/lib/repo/item';
import { dumpSpaces } from '@/lib/repo/space';
import { dumpTags } from '@/lib/repo/tag';
import { dumpAiSuggestions, dumpPromptRuns } from '@/lib/repo/ai';
import { dumpSetting } from '@/lib/repo/setting';

// Bucket Storage chứa attachment: key = <userId>/<sha256> (xem upload-check).
const STORAGE_BUCKET = 'uploads';

/** Thư mục export local: <root>/.exports/<userId>/ */
function exportsDir(userId: string): string {
  return path.join(process.cwd(), '.exports', userId);
}

/** Serialize deterministic: 2-space indent, đã sort array by id ở nơi build data. */
function serialize(data: unknown): string {
  return JSON.stringify(data, null, 2);
}

function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

/** slug từ title: 40 ký tự alphanumeric đầu (fallback 'item'). */
function slugFromTitle(title: string): string {
  const s = (title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return s || 'item';
}

/**
 * Build object data.json. Mọi array sort by id; Date → ISO string.
 * Setting loại apiKey (không bao giờ xuất key ra file).
 */
async function buildData(userId: string) {
  const [
    items,
    spaces,
    tags,
    itemSpaces,
    itemTags,
    itemLinks,
    itemVersions,
    attachments,
    aiSuggestions,
    promptRuns,
    settingRow,
  ] = await Promise.all([
    dumpItems(userId),
    dumpSpaces(userId),
    dumpTags(userId),
    dumpItemSpaces(userId),
    dumpItemTags(userId),
    dumpItemLinks(userId),
    dumpItemVersions(userId),
    dumpAttachments(userId),
    dumpAiSuggestions(userId),
    dumpPromptRuns(userId),
    dumpSetting(userId),
  ]);

  // apiKey + hasApiKey không đi vào backup — key sống ở Supabase Secrets.
  let setting: Record<string, unknown> | null = null;
  if (settingRow) {
    const rest = { ...(settingRow as Record<string, unknown>) };
    delete rest.apiKey;
    delete rest.hasApiKey;
    setting = rest;
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    userId,
    items,
    spaces,
    tags,
    itemSpaces,
    itemTags,
    itemLinks,
    itemVersions,
    attachments,
    aiSuggestions,
    promptRuns,
    setting,
  };
}

/** Gom output của ZipArchive stream thành 1 Buffer. */
function zipToBuffer(archive: ZipArchive): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    archive.on('data', (c: Buffer) => chunks.push(c));
    archive.on('error', reject);
    archive.on('end', () => resolve(Buffer.concat(chunks)));
  });
}

/**
 * Export toàn bộ dữ liệu của user → ZIP local.
 * ZIP gồm: data.json · markdown/<slug>-<id>.md mỗi item · uploads/<sha256> tải từ Storage.
 * Trả filePath + sha256(data.json).
 */
export async function exportUser(
  userId: string,
): Promise<{ filePath: string; sha256: string }> {
  const dir = exportsDir(userId);
  fs.mkdirSync(dir, { recursive: true });

  const data = await buildData(userId);
  const dataJson = serialize(data);
  // sha256 bỏ qua `exportedAt` (volatile) → cùng dữ liệu ⇒ cùng hash (deterministic).
  const stable: Record<string, unknown> = { ...data };
  delete stable.exportedAt;
  const sha256 = sha256Hex(serialize(stable));

  const archive = new ZipArchive({ zlib: { level: 9 } });
  const done = zipToBuffer(archive);

  archive.append(Buffer.from(dataJson, 'utf8'), { name: 'data.json' });

  // Markdown mỗi item (chỉ để người đọc; import chỉ dùng data.json).
  for (const it of data.items as Array<Record<string, unknown>>) {
    const id = String(it.id);
    const title = String(it.title ?? '');
    const plain = String(it.plainText ?? it.content ?? '');
    const md = `# ${title}\n\n${plain}\n`;
    archive.append(Buffer.from(md, 'utf8'), {
      name: `markdown/${slugFromTitle(title)}-${id}.md`,
    });
  }

  // Tải attachment từ Storage (service client, bypass RLS).
  const attachments = data.attachments as Array<Record<string, unknown>>;
  if (attachments.length > 0) {
    const supabase = createServiceClient();
    for (const att of attachments) {
      const storageKey = String(att.storageKey);
      const sha = String(att.sha256);
      const { data: blob, error } = await supabase.storage
        .from(STORAGE_BUCKET)
        .download(storageKey);
      if (error || !blob) continue; // file thiếu → bỏ qua, không phá export
      const buf = Buffer.from(await blob.arrayBuffer());
      archive.append(buf, { name: `uploads/${sha}` });
    }
  }

  await archive.finalize();
  const zipBuffer = await done;

  const fileName = `${Date.now()}.zip`;
  const filePath = path.join(dir, fileName);
  fs.writeFileSync(filePath, zipBuffer);

  await pruneExports(userId, BACKUP_KEEP);

  return { filePath, sha256 };
}

/**
 * Import từ ZIP buffer vào tài khoản hiện tại.
 * 1) auto-export an toàn trước. 2) unzip in-memory. 3) validate data.json (Zod;
 * schemaVersion mismatch → throw). 4) upsert scoped userId (ghi đè userId trong file).
 */
export async function importUser(zipBuffer: Buffer, userId: string): Promise<void> {
  // Snapshot an toàn trước khi ghi đè.
  await exportUser(userId);

  const directory = await unzipper.Open.buffer(zipBuffer);
  const entry = directory.files.find((f) => f.path === 'data.json');
  if (!entry) throw new Error('data.json not found in backup');

  const raw = await entry.buffer();
  const parsed = JSON.parse(raw.toString('utf8'));
  const data = backupDataSchema.parse(parsed); // throws nếu schemaVersion/shape sai

  await importAllForUser(data, userId);
}

export type ExportMeta = { fileName: string; size: number; createdAt: string };

/** Liệt kê các bản export local (mới nhất trước). */
export async function listExports(userId: string): Promise<ExportMeta[]> {
  const dir = exportsDir(userId);
  if (!fs.existsSync(dir)) return [];

  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.zip'))
    .map((fileName) => {
      const stat = fs.statSync(path.join(dir, fileName));
      return {
        fileName,
        size: stat.size,
        createdAt: stat.mtime.toISOString(),
      };
    })
    .sort((a, b) => b.fileName.localeCompare(a.fileName)); // tên = timestamp → desc
}

/** Giữ `keep` bản mới nhất, xoá phần dư (theo timestamp trong tên file). */
export async function pruneExports(userId: string, keep = BACKUP_KEEP): Promise<void> {
  const dir = exportsDir(userId);
  if (!fs.existsSync(dir)) return;

  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.zip'))
    .sort((a, b) => b.localeCompare(a)); // desc (mới nhất trước)

  for (const stale of files.slice(keep)) {
    fs.rmSync(path.join(dir, stale), { force: true });
  }
}
