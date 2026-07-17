'use client';

import { useEffect, useRef } from 'react';
import { format } from 'date-fns';
import { CalendarX } from 'lucide-react';
import { Draggable } from '@fullcalendar/interaction';
import { useUnscheduledTasks } from '@/lib/hooks/useCalendar';
import { EmptyState } from '@/components/state/EmptyState';
import { ErrorState } from '@/components/state/ErrorState';
import { LoadingState } from '@/components/state/LoadingState';

export function UnscheduledPanel() {
  const { data: tasks, isPending, isError, refetch } = useUnscheduledTasks();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!panelRef.current) return;
    const draggable = new Draggable(panelRef.current, {
      itemSelector: '[data-fc-event]',
    });
    return () => draggable.destroy();
  }, [tasks]);

  return (
    <div className="flex h-full w-72 flex-col border-l border-border">
      <div className="border-b border-border p-3">
        <h2 className="text-sm font-semibold text-foreground">Chưa xếp lịch</h2>
      </div>

      <div ref={panelRef} className="flex-1 overflow-y-auto p-2">
        {isPending && <LoadingState rows={3} />}
        {isError && <ErrorState onRetry={() => refetch()} />}
        {!isPending && !isError && tasks?.length === 0 && (
          <EmptyState
            icon={CalendarX}
            message="Không có task chưa xếp lịch"
          />
        )}
        {!isPending &&
          !isError &&
          tasks?.map((task) => (
            <div
              key={task.id}
              data-fc-event
              data-event={JSON.stringify({ id: task.id, title: task.title, duration: '01:00' })}
              className="fc-event mb-1 cursor-grab rounded-md border border-border bg-card p-2 hover:bg-muted"
            >
              <p className="text-sm font-medium text-foreground">{task.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {format(task.dueAt, 'dd/MM')}
              </p>
            </div>
          ))}
      </div>
    </div>
  );
}
