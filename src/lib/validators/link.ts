import { z } from 'zod';

// Zod ở biên: input tạo liên kết thủ công (wiki-link) trước khi chạm repo.

export const createManualLinkInput = z.object({
  sourceId: z.string().min(1),
  targetId: z.string().min(1),
});
export type CreateManualLinkInput = z.infer<typeof createManualLinkInput>;
