// prisma/seed.ts — idempotent, scoped theo user.
// seedDefaultsForUser(userId): upsert Setting (theo userId) + 3 Space (theo userId, name).
// Chạy `npm run seed` để seed một dev user cố định (SEED_USER_ID hoặc fallback).
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

// Prisma 7: URL không còn ở schema — truyền runtime. Seed/migration dùng direct.
// Prisma 7 driver adapter. Seed/migration dùng direct connection (DIRECT_URL).
const adapter = new PrismaPg({
  connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

const DEFAULT_SPACES = [
  { name: 'space_work', icon: 'briefcase', color: '#8A7BE0', sortOrder: 0 },
  { name: 'space_life', icon: 'heart', color: '#E07B9A', sortOrder: 1 },
  { name: 'space_study', icon: 'book', color: '#7BE0B0', sortOrder: 2 },
] as const;

/**
 * Seed dữ liệu mặc định cho một user. Idempotent: chạy lại không tạo bản trùng.
 * - Setting: 1 dòng / user (upsert theo @@unique([userId])).
 * - Space: 3 khu vực mặc định (upsert theo @@unique([userId, name])).
 */
export async function seedDefaultsForUser(userId: string): Promise<void> {
  await prisma.setting.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });

  for (const space of DEFAULT_SPACES) {
    await prisma.space.upsert({
      where: { userId_name: { userId, name: space.name } },
      create: {
        userId,
        name: space.name,
        icon: space.icon,
        color: space.color,
        sortOrder: space.sortOrder,
      },
      update: {},
    });
  }
}

const FALLBACK_SEED_USER_ID = '00000000-0000-0000-0000-000000000001';

async function main(): Promise<void> {
  const userId = process.env.SEED_USER_ID ?? FALLBACK_SEED_USER_ID;
  await seedDefaultsForUser(userId);
  console.log(`Seeded defaults for user ${userId}`);
}

// Chạy main() chỉ khi gọi trực tiếp (npm run seed), không khi import.
const isDirectRun =
  typeof process.argv[1] === 'string' &&
  /seed\.(ts|js)$/.test(process.argv[1]);

if (isDirectRun) {
  main()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => {
      void prisma.$disconnect();
    });
}
