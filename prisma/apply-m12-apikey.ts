// prisma/apply-m12-apikey.ts — áp migration M12 20260718010000_setting_apikey.sql
// vào DB (repo dùng hand-applied SQL, không prisma migrate deploy). Idempotent.
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const adapter = new PrismaPg({
  connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
});
const prisma = new PrismaClient({ adapter });

async function main() {
  const sqlPath = path.join(process.cwd(), 'supabase/migrations/20260718010000_setting_apikey.sql');
  const sql = fs.readFileSync(sqlPath, 'utf8');
  await prisma.$executeRawUnsafe(sql);
  const [row] = await prisma.$queryRawUnsafe<Array<{ column_name: string }>>(
    `SELECT column_name FROM information_schema.columns WHERE table_name = 'Setting' AND column_name = 'apiKey'`,
  );
  console.log('apiKey column present:', Boolean(row));
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
