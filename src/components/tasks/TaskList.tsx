'use client';

import { useRouter } from 'next/navigation';
import { CheckSquare } from 'lucide-react';
import { EmptyState } from '@/components/state/EmptyState';
import { LoadingState } from '@/components/state/LoadingState';
import { ErrorState } from '@/components/state/ErrorState';
import { TaskRow } from '@/components/tasks/TaskRow';
import { useTaskView, useSetTaskStatus } from '@/lib/hooks/useTasks';
import type { TaskView } from '@/lib/repo/task';

const EMPTY_MSG: Record<TaskView, string> = {
  today: 'Hôm nay không có việc gì. Tốt lắm!',
  tomorrow: 'Ngày mai chưa có việc gì.',
  'this-week': 'Tuần này chưa có việc gì.',
  overdue: 'Không có việc quá hạn.',
  'no-date': 'Không có việc thiếu ngày.',
  done: 'Chưa hoàn thành việc nào.',
};

export function TaskList({ view }: { view: TaskView }) {
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useTaskView(view);
  const setStatus = useSetTaskStatus(view);

  if (isLoading) return <LoadingState rows={5} />;
  if (isError) return <ErrorState onRetry={() => refetch()} />;
  if (!data || data.length === 0)
    return <EmptyState icon={CheckSquare} message={EMPTY_MSG[view]} />;

  function handleToggle(id: string, isDone: boolean) {
    setStatus.mutate({ id, taskStatus: isDone ? 'DONE' : 'TODO' });
  }

  return (
    <div className="flex flex-col gap-1 p-2">
      {data.map((task) => (
        <TaskRow
          key={task.id}
          {...task}
          onToggleDone={handleToggle}
          onClick={(id) => router.push(`/library?item=${id}`)}
        />
      ))}
    </div>
  );
}
