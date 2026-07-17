import { z } from 'zod';
import { ITEM_TYPES, ITEM_STATUSES } from '@/lib/constants';

// Zod ở biên: input API/Server Action validate trước khi chạm repo. Enum lấy từ constants (nguồn duy nhất).

export const createItemInput = z.object({
  text: z.string().trim().min(1, 'Nội dung trống'),
  type: z.enum(ITEM_TYPES).optional(),
});
export type CreateItemInput = z.infer<typeof createItemInput>;

// Đổi type. EVENT bắt buộc startAt → thiếu = ZodError = 400 (biên, trước khi chạm repo).
export const convertTypeInput = z
  .object({
    id: z.string().min(1),
    fromType: z.enum(ITEM_TYPES),
    newType: z.enum(ITEM_TYPES),
    startAt: z.coerce.date().optional(),
    dueAt: z.coerce.date().optional(),
  })
  .refine((v) => v.newType !== 'EVENT' || v.startAt != null, {
    message: 'EVENT bắt buộc có startAt',
    path: ['startAt'],
  });
export type ConvertTypeInput = z.infer<typeof convertTypeInput>;

// Cập nhật nội dung item — luôn kèm reason non-empty (sẽ tạo 1 ItemVersion).
export const updateItemInput = z.object({
  id: z.string().min(1),
  patch: z
    .object({
      title: z.string().optional(),
      content: z.string().optional(),
      plainText: z.string().optional(),
    })
    .refine((p) => Object.keys(p).length > 0, 'patch rỗng'),
  reason: z.string().trim().min(1, 'reason không được rỗng'),
});
export type UpdateItemInput = z.infer<typeof updateItemInput>;

// --- M4 Inbox ---

export const listInboxInput = z.object({
  cursor: z.string().min(1).optional(),
});
export type ListInboxInput = z.infer<typeof listInboxInput>;

// Đổi status (Lưu trữ ARCHIVED / Xong FILED). enum từ constants.
export const setItemStatusInput = z.object({
  id: z.string().min(1),
  status: z.enum(ITEM_STATUSES),
});
export type SetItemStatusInput = z.infer<typeof setItemStatusInput>;

export const itemIdInput = z.object({ id: z.string().min(1) });
export type ItemIdInput = z.infer<typeof itemIdInput>;

export const assignSpaceInput = z.object({
  itemId: z.string().min(1),
  spaceId: z.string().min(1),
});
export type AssignSpaceInput = z.infer<typeof assignSpaceInput>;

export const addTagInput = z.object({
  itemId: z.string().min(1),
  name: z.string().trim().min(1, 'Tag trống'),
});
export type AddTagInput = z.infer<typeof addTagInput>;

// --- M5b Library ---

export const listLibraryInput = z.object({
  type: z.enum(ITEM_TYPES).optional(),
  space: z.string().optional(),
  tag: z.string().optional(),
  status: z.enum(ITEM_STATUSES).optional(),
  cursor: z.string().optional(),
});
export type ListLibraryInput = z.infer<typeof listLibraryInput>;

export const searchItemsInput = z.object({
  q: z.string().default(''),
});
export type SearchItemsInput = z.infer<typeof searchItemsInput>;

// Body của PATCH autosave. Ít nhất một trong title/content/plainText.
export const patchItemInput = z
  .object({
    title: z.string().optional(),
    content: z.string().optional(),
    plainText: z.string().optional(),
    reason: z.string().trim().min(1).optional(),
    forceVersion: z.boolean().optional(),
  })
  .refine(
    (p) => p.title !== undefined || p.content !== undefined || p.plainText !== undefined,
    'patch rỗng',
  );
export type PatchItemInput = z.infer<typeof patchItemInput>;
