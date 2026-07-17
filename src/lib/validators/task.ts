import { z } from 'zod';
import { TASK_VIEWS } from '@/lib/repo/task';
import { TASK_STATUSES, PRIORITIES } from '@/lib/constants';

export const taskViewInput = z.object({
  view: z.enum(TASK_VIEWS),
});
export type TaskViewInput = z.infer<typeof taskViewInput>;

export const setTaskStatusInput = z.object({
  id: z.string().min(1),
  taskStatus: z.enum(TASK_STATUSES),
});
export type SetTaskStatusInput = z.infer<typeof setTaskStatusInput>;

export const updateTaskInput = z.object({
  id: z.string().min(1),
  priority: z.enum(PRIORITIES).optional(),
  dueAt: z.string().datetime().nullable().optional(),
});
export type UpdateTaskInput = z.infer<typeof updateTaskInput>;
