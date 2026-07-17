// prisma/reindex-fts.ts — Cập nhật lại cột tsv cho tất cả Item.
// Trigger item_tsv_trg chạy trên INSERT/UPDATE OF title,plainText.
// UPDATE title=title kích hoạt trigger cho mọi hàng hiện có.
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const adapter = new PrismaPg({
  connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Reindexing FTS (tsv) for all items…');
  const result = await prisma.$executeRawUnsafe(
    `UPDATE "Item" SET "title" = "title"`,
  );
  console.log(`Done. ${result} rows updated.`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
