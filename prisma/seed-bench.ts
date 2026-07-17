// prisma/seed-bench.ts — Tạo 5000 item cho TEST_BENCH_USER_ID để benchmark FTS.
// Idempotent: xóa hết item cũ của bench user rồi insert mới.
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const adapter = new PrismaPg({
  connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

export const TEST_BENCH_USER_ID = '00000000-0000-0000-0000-000000000099';

const ITEM_TYPES = ['NOTE', 'TASK', 'EVENT', 'LINK'] as const;
const PRIORITIES = ['NONE', 'LOW', 'MEDIUM', 'HIGH'] as const;

const SAMPLE_TOPICS = [
  'học tập', 'hoc tap', 'kiến thức', 'ghi chú', 'công việc', 'dự án',
  'RAG', 'vector database', 'machine learning', 'lập trình', 'TypeScript',
  'Postgres', 'Supabase', 'Next.js', 'React', 'full-text search',
  'second brain', 'pkm', 'zettelkasten', 'tư duy', 'sáng tạo',
  'thư viện', 'tài liệu', 'nghiên cứu', 'phân tích', 'tổng hợp',
];

function rnd<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

async function main() {
  console.log(`Seeding 5000 bench items for user ${TEST_BENCH_USER_ID}…`);

  // Xóa item cũ
  await prisma.item.deleteMany({ where: { userId: TEST_BENCH_USER_ID } });

  const BATCH = 200;
  const TOTAL = 5000;

  for (let i = 0; i < TOTAL; i += BATCH) {
    const data = Array.from({ length: Math.min(BATCH, TOTAL - i) }, (_, j) => {
      const idx = i + j;
      const topic1 = rnd(SAMPLE_TOPICS);
      const topic2 = rnd(SAMPLE_TOPICS);
      const type = ITEM_TYPES[idx % ITEM_TYPES.length];
      const title = `[${idx}] ${topic1} — ghi chú về ${topic2}`;
      const plainText = `Nội dung chi tiết về ${topic1} và ${topic2}. Item số ${idx}. Tìm kiếm full-text search Postgres.`;

      return {
        userId: TEST_BENCH_USER_ID,
        type,
        status: 'FILED' as const,
        title,
        content: `{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"${plainText.replace(/"/g, '\\"')}"}]}]}`,
        plainText,
        priority: PRIORITIES[idx % PRIORITIES.length],
        taskStatus: type === 'TASK' ? 'TODO' : null,
      };
    });

    await prisma.item.createMany({ data });
    process.stdout.write(`  ${Math.min(i + BATCH, TOTAL)}/${TOTAL}\r`);
  }

  console.log('\nDone. Run: npx vitest bench tests/bench/search.bench.ts');
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
