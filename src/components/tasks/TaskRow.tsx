'use client';

import { useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { SpaceChip } from '@/components/item/SpaceChip';
import { PriorityDot } from '@/components/tasks/PriorityDot';
import { format, isToday, isPast } from 'date-fns';
import { toZonedTime } from 'date-fns-tz';
import { APP_TZ } from '@/lib/date';

type TaskRowProps = {
  id: string;
  title: string;
  dueAt: Date | null;
  priority: string;
  taskStatus: string;
  spaces: { spaceId: string; name: string; color: string }[];
  onToggleDone: (id: string, isDone: boolean) => void;
  onClick: (id: string) => void;
};

export function TaskRow({
  id,
  title,
  dueAt,
  priority,
  taskStatus,
  spaces,
  onToggleDone,
  onClick,
}: TaskRowProps) {
  const [leaving, setLeaving] = useState(false);
  const isDone = taskStatus === 'DONE';

  function handleCheck(checked: boolean) {
    if (checked) {
      setLeaving(true);
      setTimeout(() => onToggleDone(id, true), 400);
    } else {
      onToggleDone(id, false);
    }
  }

  const dueDateDisplay = dueAt ? (() => {
    const zoned = toZonedTime(dueAt, APP_TZ);
    const overdue = !isDone && isPast(zoned) && !isToday(zoned);
    return (
      <span className={`text-xs ${overdue ? 'text-red-400' : 'text-muted-foreground'}`}>
        {format(zoned, 'd/M')}
      </span>
    );
  })() : null;

  return (
    <div
      className={`flex items-center gap-3 rounded-md px-3 py-2 transition-all hover:bg-muted/50
        ${leaving ? 'translate-x-2 opacity-0 duration-400' : 'opacity-100 duration-150'}`}
    >
      <Checkbox
        checked={isDone}
        onCheckedChange={handleCheck}
        aria-label={`Hoàn thành: ${title}`}
      />
      <PriorityDot priority={priority} />
      <button
        type="button"
        className={`flex-1 text-left text-sm ${isDone ? 'text-muted-foreground line-through' : ''}`}
        onClick={() => onClick(id)}
      >
        {title}
      </button>
      <div className="flex shrink-0 items-center gap-2">
        {spaces.slice(0, 2).map((s) => (
          <SpaceChip key={s.spaceId} name={s.name} color={s.color} />
        ))}
        {dueDateDisplay}
      </div>
    </div>
  );
}
