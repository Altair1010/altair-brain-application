import { z } from 'zod';
import { SCHEMA_VERSION } from '@/lib/constants';

// Validate cấu trúc data.json khi import. Từng row giữ ở dạng record thô —
// upsert scoped userId ở importUser sẽ ghi đè userId, ràng buộc CHECK/FK
// enforce ở Postgres. z.literal(SCHEMA_VERSION) → import file schema khác version = throw.

const row = z.record(z.string(), z.unknown());

export const backupDataSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  exportedAt: z.string(),
  userId: z.string(),
  items: z.array(row),
  spaces: z.array(row),
  tags: z.array(row),
  itemSpaces: z.array(row),
  itemTags: z.array(row),
  itemLinks: z.array(row),
  itemVersions: z.array(row),
  attachments: z.array(row),
  aiSuggestions: z.array(row),
  promptRuns: z.array(row),
  setting: row.nullable(),
});

export type BackupData = z.infer<typeof backupDataSchema>;
