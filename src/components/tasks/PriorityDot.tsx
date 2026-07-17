'use client';

const COLOR: Record<string, string> = {
  HIGH: 'bg-red-500',
  MEDIUM: 'bg-yellow-400',
  LOW: 'bg-blue-400',
  NONE: 'bg-transparent border border-border',
};

export function PriorityDot({ priority }: { priority: string }) {
  return (
    <span
      className={`inline-block h-2 w-2 shrink-0 rounded-full ${COLOR[priority] ?? COLOR.NONE}`}
      aria-label={`Ưu tiên ${priority}`}
    />
  );
}
