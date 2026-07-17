import { z } from 'zod';

export const listVersionsInput = z.object({
  itemId: z.string().min(1),
});

export const restoreVersionInput = z.object({
  itemId: z.string().min(1),
  versionId: z.string().min(1),
  reason: z.string().trim().min(1),
});

export type ListVersionsInput = z.infer<typeof listVersionsInput>;
export type RestoreVersionInput = z.infer<typeof restoreVersionInput>;
