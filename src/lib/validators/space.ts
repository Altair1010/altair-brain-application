import { z } from 'zod';

export const createSpaceInput = z.object({
  name: z.string().trim().min(1, 'Tên Space trống'),
  color: z.string().optional(),
  icon: z.string().optional(),
});
export type CreateSpaceInput = z.infer<typeof createSpaceInput>;

export const updateSpaceInput = z.object({
  id: z.string().min(1),
  patch: z.object({
    name: z.string().trim().min(1).optional(),
    color: z.string().optional(),
    icon: z.string().optional(),
    sortOrder: z.number().int().optional(),
  }).refine((p) => Object.keys(p).length > 0, 'patch rỗng'),
});
export type UpdateSpaceInput = z.infer<typeof updateSpaceInput>;

export const deleteSpaceInput = z.object({ id: z.string().min(1) });
export type DeleteSpaceInput = z.infer<typeof deleteSpaceInput>;

export const removeItemFromSpaceInput = z.object({
  itemId: z.string().min(1),
  spaceId: z.string().min(1),
});
export type RemoveItemFromSpaceInput = z.infer<typeof removeItemFromSpaceInput>;

export const listSpaceItemsInput = z.object({
  spaceId: z.string().min(1),
  cursor: z.string().optional(),
});
export type ListSpaceItemsInput = z.infer<typeof listSpaceItemsInput>;

export const removeTagFromItemInput = z.object({
  itemId: z.string().min(1),
  tagId: z.string().min(1),
});
export type RemoveTagFromItemInput = z.infer<typeof removeTagFromItemInput>;
