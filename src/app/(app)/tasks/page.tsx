'use client';

import { useState } from 'react';
import { TaskList } from '@/components/tasks/TaskList';
import type { TaskView } from '@/lib/repo/task';

const TABS: { key: TaskView; label: string }[] = [
  { key: 'today', label: 'Hôm nay' },
  { key: 'tomorrow', label: 'Ngày mai' },
  { key: 'this-week', label: 'Tuần này' },
  { key: 'overdue', label: 'Quá hạn' },
  { key: 'no-date', label: 'Không có ngày' },
  { key: 'done', label: 'Đã hoàn thành' },
];

export default function TasksPage() {
  const [view, setView] = useState<TaskView>('today');

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="border-b border-border px-4 pt-4">
        <h1 className="mb-3 font-heading text-xl font-semibold">Công việc</h1>
        <div className="flex gap-1 overflow-x-auto pb-0" role="tablist">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              role="tab"
              aria-selected={view === tab.key}
              onClick={() => setView(tab.key)}
              className={`shrink-0 rounded-t-md px-3 py-1.5 text-sm transition-colors
                ${
                  view === tab.key
                    ? 'border-b-2 border-primary font-medium text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1 overflow-y-auto" role="tabpanel">
        <TaskList view={view} />
      </div>
    </div>
  );
}
