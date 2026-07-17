'use client';

import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import viLocale from '@fullcalendar/core/locales/vi';
import { useCalendarItems, useUpdateSchedule, useScheduleItem } from '@/lib/hooks/useCalendar';
import { ErrorState } from '@/components/state/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import type { CalendarItem } from '@/lib/repo/calendar';

type CalendarGridProps = {
  from: Date;
  to: Date;
};

function toFCEvent(item: CalendarItem) {
  return {
    id: item.id,
    title: item.title,
    start: item.startAt,
    end: item.endAt ?? undefined,
    allDay: item.allDay,
    classNames: [item.type.toLowerCase()],
    extendedProps: { type: item.type },
  };
}

// Use `any` for FC callback args to avoid missing type exports in this version
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type FCEventArg = any;

export function CalendarGrid({ from, to }: CalendarGridProps) {
  const { data: items, isPending, isError, refetch } = useCalendarItems(from, to);
  const updateSchedule = useUpdateSchedule();
  const scheduleItem = useScheduleItem();

  const handleEventDrop = (arg: FCEventArg) => {
    const start: Date | null = arg.event.start;
    const end: Date | null = arg.event.end;
    if (!start) return;
    updateSchedule.mutate({
      id: arg.event.id as string,
      startAt: start.toISOString(),
      endAt: (end ?? new Date(start.getTime() + 60 * 60 * 1000)).toISOString(),
    });
  };

  const handleEventResize = (arg: FCEventArg) => {
    const start: Date | null = arg.event.start;
    const end: Date | null = arg.event.end;
    if (!start || !end) return;
    updateSchedule.mutate({
      id: arg.event.id as string,
      startAt: start.toISOString(),
      endAt: end.toISOString(),
    });
  };

  const handleEventReceive = (arg: FCEventArg) => {
    const start: Date | null = arg.event.start;
    const end: Date | null = arg.event.end;
    if (!start) return;
    scheduleItem.mutate({
      id: arg.event.id as string,
      startAt: start.toISOString(),
      endAt: (end ?? new Date(start.getTime() + 60 * 60 * 1000)).toISOString(),
    });
    // Remove from calendar — will be re-added via query invalidation
    arg.event.remove();
  };

  if (isError) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <ErrorState onRetry={() => refetch()} />
      </div>
    );
  }

  return (
    <div className="relative flex-1 overflow-hidden">
      {isPending && (
        <div className="absolute inset-0 z-10 flex flex-col gap-3 bg-background/80 p-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-full w-full" />
        </div>
      )}
      <FullCalendar
        plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
        initialView="timeGridWeek"
        headerToolbar={{
          left: 'prev,next today',
          center: 'title',
          right: 'timeGridDay,timeGridWeek,dayGridMonth',
        }}
        locale={viLocale}
        firstDay={1}
        nowIndicator
        droppable
        editable
        height="100%"
        events={(items ?? []).map(toFCEvent)}
        eventDrop={handleEventDrop}
        eventResize={handleEventResize}
        eventReceive={handleEventReceive}
      />
    </div>
  );
}
