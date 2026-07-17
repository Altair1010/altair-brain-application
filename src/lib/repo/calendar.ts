// src/lib/repo/calendar.ts — Calendar-specific queries. Scoped userId + deletedAt:null.
import { prisma } from '@/lib/db';

export type CalendarItem = {
  id: string;
  title: string;
  type: string;
  startAt: Date;
  endAt: Date | null;
  allDay: boolean;
  dueAt: Date | null;
};

export type UnscheduledTask = {
  id: string;
  title: string;
  dueAt: Date;
  priority: string;
};

/**
 * Lấy item cho calendar trong khoảng [from, to].
 * Bao gồm:
 * - TASK/EVENT có startAt != null (timed events trên grid)
 * - TASK có dueAt != null + startAt == null → allDay=true tại ngày dueAt
 */
export async function listCalendarItems(
  userId: string,
  from: Date,
  to: Date,
): Promise<CalendarItem[]> {
  const rows = await prisma.item.findMany({
    where: {
      userId,
      deletedAt: null,
      OR: [
        // Timed: type TASK hoặc EVENT có startAt trong [from, to]
        {
          type: { in: ['TASK', 'EVENT'] },
          startAt: { gte: from, lte: to },
        },
        // All-day task: TASK có dueAt trong [from, to] + startAt null
        {
          type: 'TASK',
          startAt: null,
          dueAt: { gte: from, lte: to },
        },
      ],
    },
    orderBy: [{ startAt: 'asc' }, { dueAt: 'asc' }],
    select: {
      id: true,
      title: true,
      type: true,
      startAt: true,
      endAt: true,
      allDay: true,
      dueAt: true,
    },
  });

  return rows.map((r) => {
    // All-day task: map dueAt → startAt
    if (r.startAt === null && r.dueAt !== null) {
      return {
        id: r.id,
        title: r.title,
        type: r.type,
        startAt: r.dueAt,
        endAt: null,
        allDay: true,
        dueAt: r.dueAt,
      };
    }
    return {
      id: r.id,
      title: r.title,
      type: r.type,
      startAt: r.startAt!,
      endAt: r.endAt,
      allDay: r.allDay,
      dueAt: r.dueAt,
    };
  });
}

/**
 * Task chưa xếp lịch: TASK + dueAt != null + startAt == null + taskStatus != 'DONE'.
 */
export async function listUnscheduledTasks(userId: string): Promise<UnscheduledTask[]> {
  const rows = await prisma.item.findMany({
    where: {
      userId,
      deletedAt: null,
      type: 'TASK',
      startAt: null,
      dueAt: { not: null },
      NOT: { taskStatus: 'DONE' },
    },
    orderBy: [{ dueAt: 'asc' }, { priority: 'desc' }],
    select: {
      id: true,
      title: true,
      dueAt: true,
      priority: true,
    },
  });

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    dueAt: r.dueAt!,
    priority: r.priority,
  }));
}
