import { prisma } from '@/lib/db';

/**
 * Xoá TOÀN BỘ dữ liệu của user theo thứ tự FK-safe (con trước, cha sau).
 * KHÔNG xoá Setting — giữ nguyên preferences của user.
 * Prisma bypass RLS nên mọi deleteMany phải scope userId thủ công.
 */
export async function deleteAllForUser(userId: string): Promise<void> {
  await prisma.$transaction([
    prisma.aiSuggestion.deleteMany({ where: { userId } }),
    prisma.promptRun.deleteMany({ where: { userId } }),
    prisma.itemVersion.deleteMany({ where: { userId } }),
    prisma.itemLink.deleteMany({ where: { userId } }),
    prisma.itemTag.deleteMany({ where: { userId } }),
    prisma.itemSpace.deleteMany({ where: { userId } }),
    prisma.attachment.deleteMany({ where: { userId } }),
    prisma.item.deleteMany({ where: { userId } }),
    prisma.tag.deleteMany({ where: { userId } }),
    prisma.space.deleteMany({ where: { userId } }),
  ]);
}
