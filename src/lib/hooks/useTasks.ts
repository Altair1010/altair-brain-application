'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { listTasksAction, setTaskStatusAction } from '@/lib/actions/task';
import type { TaskView } from '@/lib/repo/task';

export function useTaskView(view: TaskView) {
  return useQuery({
    queryKey: ['tasks', view],
    queryFn: () => listTasksAction({ view }),
  });
}

export function useSetTaskStatus(view: TaskView) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: string; taskStatus: string }) =>
      setTaskStatusAction(args as Parameters<typeof setTaskStatusAction>[0]),
    onMutate: async ({ id, taskStatus }) => {
      await qc.cancelQueries({ queryKey: ['tasks', view] });
      const prev = qc.getQueryData(['tasks', view]);
      qc.setQueryData(
        ['tasks', view],
        (old: Awaited<ReturnType<typeof listTasksAction>> | undefined) =>
          (old ?? []).map((t) => (t.id === id ? { ...t, taskStatus } : t)),
      );
      return { prev };
    },
    onError: (_err, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(['tasks', view], ctx.prev);
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
}
