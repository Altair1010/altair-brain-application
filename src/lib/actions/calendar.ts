'use server';

import { createClient } from '@/lib/supabase/server';
import {
  listCalendarItems,
  listUnscheduledTasks,
  type CalendarItem,
  type UnscheduledTask,
} from '@/lib/repo/calendar';
import { updateItem } from '@/lib/repo/item';
import {
  calendarRangeInput,
  scheduleItemInput,
  updateScheduleInput,
  type CalendarRangeInput,
  type ScheduleItemInput,
  type UpdateScheduleInput,
} from '@/lib/validators/calendar';

async function requireUserId(): Promise<string> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Chưa đăng nhập');
  return user.id;
}

export async function listCalendarItemsAction(raw: CalendarRangeInput): Promise<CalendarItem[]> {
  const input = calendarRangeInput.parse(raw);
  const userId = await requireUserId();
  return listCalendarItems(userId, new Date(input.from), new Date(input.to));
}

export async function listUnscheduledTasksAction(): Promise<UnscheduledTask[]> {
  const userId = await requireUserId();
  return listUnscheduledTasks(userId);
}

export async function scheduleItemAction(raw: ScheduleItemInput): Promise<void> {
  const input = scheduleItemInput.parse(raw);
  const userId = await requireUserId();

  const startAt = new Date(input.startAt);
  const endAt = new Date(input.endAt);
  if (endAt < startAt) throw new Error('endAt phải >= startAt');

  await updateItem({
    id: input.id,
    userId,
    patch: { startAt, endAt, allDay: false },
    reason: 'Xếp lịch',
    authorKind: 'USER',
    versionPolicy: 'AUTO',
  });
}

export async function updateScheduleAction(raw: UpdateScheduleInput): Promise<void> {
  const input = updateScheduleInput.parse(raw);
  const userId = await requireUserId();

  const startAt = new Date(input.startAt);
  const endAt = new Date(input.endAt);
  if (endAt < startAt) throw new Error('endAt phải >= startAt');

  await updateItem({
    id: input.id,
    userId,
    patch: { startAt, endAt, allDay: false },
    reason: 'Cập nhật lịch',
    authorKind: 'USER',
    versionPolicy: 'AUTO',
  });
}
