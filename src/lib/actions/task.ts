'use server';

import { createClient } from '@/lib/supabase/server';
import { listTasksByView, type TaskItem, type TaskView } from '@/lib/repo/task';
import { updateItem } from '@/lib/repo/item';
import {
  taskViewInput,
  setTaskStatusInput,
  updateTaskInput,
  type TaskViewInput,
  type SetTaskStatusInput,
  type UpdateTaskInput,
} from '@/lib/validators/task';

async function requireUserId(): Promise<string> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Chưa đăng nhập');
  return user.id;
}

export async function listTasksAction(raw: TaskViewInput): Promise<TaskItem[]> {
  const input = taskViewInput.parse(raw);
  const userId = await requireUserId();
  return listTasksByView(userId, input.view as TaskView);
}

/** Đổi taskStatus (DONE ↔ TODO/DOING). Không tạo ItemVersion (metadata). */
export async function setTaskStatusAction(raw: SetTaskStatusInput): Promise<void> {
  const input = setTaskStatusInput.parse(raw);
  const userId = await requireUserId();
  await updateItem({
    id: input.id,
    userId,
    patch: { taskStatus: input.taskStatus },
    reason: `Đánh dấu task ${input.taskStatus}`,
    authorKind: 'USER',
    versionPolicy: 'AUTO',
  });
}

/** Cập nhật priority và/hoặc dueAt. */
export async function updateTaskAction(raw: UpdateTaskInput): Promise<void> {
  const input = updateTaskInput.parse(raw);
  const userId = await requireUserId();
  await updateItem({
    id: input.id,
    userId,
    patch: {
      ...(input.priority !== undefined ? { priority: input.priority } : {}),
      ...(input.dueAt !== undefined
        ? { dueAt: input.dueAt ? new Date(input.dueAt) : null }
        : {}),
    },
    reason: 'Cập nhật task',
    authorKind: 'USER',
    versionPolicy: 'AUTO',
  });
}
