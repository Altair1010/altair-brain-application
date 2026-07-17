import type { LucideIcon } from 'lucide-react';
import { Inbox } from 'lucide-react';

// Empty: icon nhạt + 1 câu + CTA tuỳ chọn (§F). VD "Inbox trống. Ghi một điều đi."
type EmptyStateProps = {
  icon?: LucideIcon;
  message: string;
  action?: React.ReactNode;
};

export function EmptyState({ icon: Icon = Inbox, message, action }: EmptyStateProps) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <Icon className="size-10 text-muted-foreground/40" aria-hidden />
      <p className="text-sm text-muted-foreground">{message}</p>
      {action}
    </div>
  );
}
