import { Button } from '@/components/ui/button';

// Error: câu tiếng Việt + nút "Thử lại". Cấm hiện stack trace (§F).
type ErrorStateProps = {
  message?: string;
  onRetry: () => void;
};

export function ErrorState({
  message = 'Đã có lỗi khi tải dữ liệu.',
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center"
    >
      <p className="text-sm text-muted-foreground">{message}</p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Thử lại
      </Button>
    </div>
  );
}
