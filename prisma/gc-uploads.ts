// prisma/gc-uploads.ts — dọn Storage objects mồ côi (Item đã soft-delete còn Attachment row).
// Usage: npm run gc:uploads
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { createClient } from '@supabase/supabase-js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }),
});

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
);

async function main() {
  // Tìm tất cả Attachment thuộc Item đã soft-delete (deletedAt IS NOT NULL)
  const orphans = await prisma.attachment.findMany({
    where: { item: { deletedAt: { not: null } } },
    select: { id: true, userId: true, sha256: true, storageKey: true },
  });

  if (orphans.length === 0) {
    console.log('gc:uploads — no orphaned attachments found.');
    return;
  }

  let removed = 0;
  for (const o of orphans) {
    const { error } = await supabase.storage.from('uploads').remove([o.storageKey]);
    if (error) {
      console.error(`gc: failed to remove ${o.storageKey}:`, error.message);
    } else {
      removed++;
    }
  }

  // Xóa các Attachment row sau khi đã dọn Storage
  await prisma.attachment.deleteMany({
    where: { id: { in: orphans.map((o) => o.id) } },
  });

  console.log(`gc:uploads done — removed ${removed} storage object(s), deleted ${orphans.length} row(s).`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
