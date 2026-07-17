'use client';

import dynamic from 'next/dynamic';
import { startOfWeekMonday, endOfWeekSunday } from '@/lib/date';
import { UnscheduledPanel } from './UnscheduledPanel';
import { Skeleton } from '@/components/ui/skeleton';

// FullCalendar must be rendered client-side only (uses browser APIs)
const CalendarGrid = dynamic(() => import('./CalendarGrid').then((m) => m.CalendarGrid), {
  ssr: false,
  loading: () => (
    <div className="flex flex-1 flex-col gap-3 p-4">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-full w-full" />
    </div>
  ),
});

export function CalendarView() {
  const now = new Date();
  const from = startOfWeekMonday(now);
  const to = endOfWeekSunday(now);

  return (
    <div className="flex h-full flex-1 flex-row overflow-hidden">
      <CalendarGrid from={from} to={to} />
      <UnscheduledPanel />
    </div>
  );
}
