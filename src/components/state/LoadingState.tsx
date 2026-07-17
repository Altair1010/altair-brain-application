import { Skeleton } from '@/components/ui/skeleton';

// Loading: skeleton đúng hình dạng nội dung. Cấm spinner toàn trang (§F).
type LoadingStateProps = {
  rows?: number;
};

export function LoadingState({ rows = 4 }: LoadingStateProps) {
  return (
    <div className="flex flex-col gap-3 p-4" aria-busy>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex flex-col gap-2 rounded-xl border border-border p-4">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-3 w-24" />
        </div>
      ))}
    </div>
  );
}
