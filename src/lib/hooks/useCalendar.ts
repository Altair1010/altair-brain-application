'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  listCalendarItemsAction,
  listUnscheduledTasksAction,
  scheduleItemAction,
  updateScheduleAction,
} from '@/lib/actions/calendar';
import type { CalendarItem, UnscheduledTask } from '@/lib/repo/calendar';
import type { ScheduleItemInput, UpdateScheduleInput } from '@/lib/validators/calendar';

export function useCalendarItems(from: Date, to: Date) {
  return useQuery({
    queryKey: ['calendar', from.toISOString(), to.toISOString()],
    queryFn: () =>
      listCalendarItemsAction({ from: from.toISOString(), to: to.toISOString() }),
  });
}

export function useUnscheduledTasks() {
  return useQuery({
    queryKey: ['calendar', 'unscheduled'],
    queryFn: () => listUnscheduledTasksAction(),
  });
}

export function useScheduleItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: ScheduleItemInput) => scheduleItemAction(args),
    onMutate: async ({ id }) => {
      await qc.cancelQueries({ queryKey: ['calendar', 'unscheduled'] });
      const prev = qc.getQueryData<UnscheduledTask[]>(['calendar', 'unscheduled']);
      qc.setQueryData<UnscheduledTask[]>(
        ['calendar', 'unscheduled'],
        (old) => (old ?? []).filter((t) => t.id !== id),
      );
      return { prev };
    },
    onError: (_err, _v, ctx) => {
      if (ctx?.prev) {
        qc.setQueryData(['calendar', 'unscheduled'], ctx.prev);
      }
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['calendar'] });
      qc.invalidateQueries({ queryKey: ['calendar', 'unscheduled'] });
    },
  });
}

export function useUpdateSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: UpdateScheduleInput) => updateScheduleAction(args),
    onMutate: async (input) => {
      // Optimistic: update the event in all calendar queries
      const queries = qc.getQueriesData<CalendarItem[]>({ queryKey: ['calendar'] });
      const snapshots: { queryKey: readonly unknown[]; prev: CalendarItem[] | undefined }[] = [];
      for (const [queryKey, data] of queries) {
        if (!Array.isArray(data)) continue;
        snapshots.push({ queryKey, prev: data });
        qc.setQueryData<CalendarItem[]>(
          queryKey,
          data.map((item) =>
            item.id === input.id
              ? { ...item, startAt: new Date(input.startAt), endAt: new Date(input.endAt), allDay: false }
              : item,
          ),
        );
      }
      return { snapshots };
    },
    onError: (_err, _v, ctx) => {
      if (ctx?.snapshots) {
        for (const { queryKey, prev } of ctx.snapshots) {
          qc.setQueryData(queryKey, prev);
        }
      }
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['calendar'] });
    },
  });
}
