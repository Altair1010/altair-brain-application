// src/lib/repo/task.ts — Task-specific queries. NGUỒN DUY NHẤT gọi prisma.item.* cho task.
import { prisma } from '@/lib/db';
import {
  startOfToday,
  endOfToday,
  startOfTomorrow,
  endOfTomorrow,
  startOfWeekMonday,
  endOfWeekSunday,
} from '@/lib/date';

export const TASK_VIEWS = [
  'today',
  'tomorrow',
  'this-week',
  'overdue',
  'no-date',
  'done',
] as const;
export type TaskView = (typeof TASK_VIEWS)[number];

export type TaskItem = {
  id: string;
  title: string;
  dueAt: Date | null;
  priority: string;
  taskStatus: string;
  status: string;
  spaces: { spaceId: string; name: string; color: string }[];
  tags: { tagId: string; name: string }[];
};

/**
 * Pure helper: xác định view nào một task thuộc về — dùng để viết unit test.
 * @param now - UTC instant đại diện cho "bây giờ" (injectable cho test)
 * Returns null nếu dueAt nằm ngoài mọi view (future > this week, không phải DONE).
 */
export function classifyTaskView(
  dueAt: Date | null,
  taskStatus: string,
  now: Date = new Date(),
): TaskView | null {
  if (taskStatus === 'DONE') return 'done';
  if (dueAt === null) return 'no-date';

  const sot = startOfToday(now);
  const eot = endOfToday(now);
  const sotm = startOfTomorrow(now);
  const eotm = endOfTomorrow(now);
  const sowm = startOfWeekMonday(now);
  const eows = endOfWeekSunday(now);

  if (dueAt < sot) return 'overdue';
  if (dueAt >= sot && dueAt <= eot) return 'today';
  if (dueAt >= sotm && dueAt <= eotm) return 'tomorrow';
  if (dueAt >= sowm && dueAt <= eows) return 'this-week';
  return null;
}

function taskSelect() {
  return {
    id: true,
    title: true,
    dueAt: true,
    priority: true,
    taskStatus: true,
    status: true,
    spaces: {
      select: {
        spaceId: true,
        space: { select: { id: true, name: true, color: true, deletedAt: true } },
      },
    },
    tags: { select: { tagId: true, tag: { select: { id: true, name: true } } } },
  };
}

function mapTask(r: {
  id: string;
  title: string;
  dueAt: Date | null;
  priority: string;
  taskStatus: string | null;
  status: string;
  spaces: {
    spaceId: string;
    space: { id: string; name: string; color: string; deletedAt: Date | null } | null;
  }[];
  tags: { tagId: string; tag: { id: string; name: string } | null }[];
}): TaskItem {
  return {
    id: r.id,
    title: r.title,
    dueAt: r.dueAt,
    priority: r.priority,
    taskStatus: r.taskStatus ?? 'TODO',
    status: r.status,
    spaces: r.spaces
      .filter((s) => s.space && s.space.deletedAt == null)
      .map((s) => ({ spaceId: s.spaceId, name: s.space!.name, color: s.space!.color })),
    tags: r.tags
      .filter((t) => t.tag != null)
      .map((t) => ({ tagId: t.tagId, name: t.tag!.name })),
  };
}

/** Lấy danh sách task theo view. Scoped theo userId + type TASK + deletedAt:null. */
export async function listTasksByView(
  userId: string,
  view: TaskView,
): Promise<TaskItem[]> {
  const base = { userId, type: 'TASK' as const, deletedAt: null };
  const now = new Date();

  const sot = startOfToday(now);
  const eot = endOfToday(now);
  const sotm = startOfTomorrow(now);
  const eotm = endOfTomorrow(now);
  const sowm = startOfWeekMonday(now);
  const eows = endOfWeekSunday(now);

  let where: object;
  switch (view) {
    case 'today':
      where = { ...base, dueAt: { gte: sot, lte: eot }, NOT: { taskStatus: 'DONE' } };
      break;
    case 'tomorrow':
      where = { ...base, dueAt: { gte: sotm, lte: eotm }, NOT: { taskStatus: 'DONE' } };
      break;
    case 'this-week':
      where = { ...base, dueAt: { gte: sowm, lte: eows }, NOT: { taskStatus: 'DONE' } };
      break;
    case 'overdue':
      where = { ...base, dueAt: { lt: sot }, NOT: { taskStatus: 'DONE' } };
      break;
    case 'no-date':
      where = { ...base, dueAt: null, NOT: { taskStatus: 'DONE' } };
      break;
    case 'done':
      where = { ...base, taskStatus: 'DONE' };
      break;
  }

  const rows = await prisma.item.findMany({
    where,
    orderBy: [{ dueAt: 'asc' }, { priority: 'desc' }, { updatedAt: 'desc' }],
    select: taskSelect(),
  });

  return rows.map(mapTask);
}
