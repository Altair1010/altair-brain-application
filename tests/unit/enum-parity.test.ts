// enum-parity.test.ts
// REQUIRES A RUNNING DATABASE. Set DATABASE_URL_LIVE (a direct Postgres URL) to
// enable — otherwise the suite is skipped so offline CI stays green.
//
// Đọc CHECK constraint thật từ pg_constraint / information_schema và so với
// src/lib/constants.ts. Drift (thêm/xóa giá trị enum ở DB mà không đổi constants,
// hoặc ngược lại) => fail.
import { afterAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  ITEM_TYPES,
  ITEM_STATUSES,
  TASK_STATUSES,
  PRIORITIES,
  LINK_SOURCES,
  LINK_STATUSES,
  AUTHOR_KINDS,
  AI_ACTIONS,
  SUGGESTION_STATUSES,
  ATTACHMENT_KINDS,
  AI_MODES,
  THEMES,
} from '../../src/lib/constants';

const LIVE = !!process.env.DATABASE_URL_LIVE;

// Prisma 7: URL không còn ở schema — dùng driver adapter, trỏ tới DB test.
const prisma = LIVE
  ? new PrismaClient({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL_LIVE }),
    })
  : null;

/** Trích tập giá trị 'X','Y' từ định nghĩa CHECK constraint của một constraint. */
async function checkValues(constraintName: string): Promise<Set<string>> {
  const rows = await prisma!.$queryRaw<{ def: string }[]>`
    SELECT pg_get_constraintdef(oid) AS def
    FROM pg_constraint
    WHERE conname = ${constraintName}
    LIMIT 1
  `;
  if (rows.length === 0) {
    throw new Error(`CHECK constraint not found: ${constraintName}`);
  }
  const literals = rows[0].def.match(/'([^']*)'/g) ?? [];
  return new Set(literals.map((l) => l.slice(1, -1)));
}

const cases: Array<[string, string, readonly string[]]> = [
  ['Item.type', 'item_type_chk', ITEM_TYPES],
  ['Item.status', 'item_status_chk', ITEM_STATUSES],
  ['Item.taskStatus', 'item_taskstatus_chk', TASK_STATUSES],
  ['Item.priority', 'item_priority_chk', PRIORITIES],
  ['ItemVersion.authorKind', 'version_authorkind_chk', AUTHOR_KINDS],
  ['ItemLink.source', 'itemlink_src_chk', LINK_SOURCES],
  ['ItemLink.status', 'itemlink_sta_chk', LINK_STATUSES],
  ['AiSuggestion.action', 'aisuggestion_action_chk', AI_ACTIONS],
  ['AiSuggestion.status', 'aisuggestion_status_chk', SUGGESTION_STATUSES],
  ['Attachment.kind', 'attachment_kind_chk', ATTACHMENT_KINDS],
  ['Setting.aiMode', 'setting_aimode_chk', AI_MODES],
  ['Setting.theme', 'setting_theme_chk', THEMES],
];

describe.skipIf(!LIVE)('enum parity (constants.ts <-> DB CHECK constraints)', () => {
  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it.each(cases)('%s matches CHECK constraint %s', async (_label, constraint, expected) => {
    const dbValues = await checkValues(constraint);
    expect([...dbValues].sort()).toEqual([...expected].sort());
  });
});
