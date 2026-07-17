'use client';

import { Sparkles } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/state/EmptyState';
import { LoadingState } from '@/components/state/LoadingState';
import { ErrorState } from '@/components/state/ErrorState';
import { InboxRow } from '@/components/inbox/InboxRow';
import { useInboxItems, useSpaces } from '@/lib/hooks/useInbox';
import { useUiStore } from '@/store/ui';
import { runAiAction } from '@/lib/actions/ai';

export default function InboxPage() {
  const query = useInboxItems();
  const spacesQuery = useSpaces();
  const setCaptureOpen = useUiStore((s) => s.setCaptureOpen);

  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const aiMode = query.data?.pages[0]?.aiMode ?? 'OFF';
  const spaces = spacesQuery.data ?? [];

  const suggestAll = useMutation({
    mutationFn: async () => {
      await Promise.all(
        items.flatMap((item) => [
          runAiAction({ itemId: item.id, action: 'SUGGEST_SPACE' }),
          runAiAction({ itemId: item.id, action: 'SUGGEST_TAGS' }),
        ]),
      );
    },
    onSuccess: () => toast(`Đã gợi ý cho ${items.length} mục. Mở từng mục để xem.`),
    onError: () => toast.error('Một số gợi ý thất bại. Thử lại.'),
  });

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-border p-4">
        <h1 className="font-heading text-xl font-semibold">Hộp thư</h1>
        {aiMode !== 'OFF' && (
          <Button
            size="sm"
            variant="outline"
            disabled={items.length === 0 || suggestAll.isPending}
            onClick={() => suggestAll.mutate()}
          >
            <Sparkles className="size-4" /> Gợi ý sắp xếp
          </Button>
        )}
      </div>

      {query.isPending ? (
        <LoadingState rows={5} />
      ) : query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          message="Hộp thư trống. Ghi một điều đi."
          action={
            <Button size="sm" onClick={() => setCaptureOpen(true)}>
              Ghi nhanh
            </Button>
          }
        />
      ) : (
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          {items.map((item) => (
            <InboxRow key={item.id} item={item} spaces={spaces} />
          ))}
          {query.hasNextPage && (
            <Button
              variant="outline"
              onClick={() => query.fetchNextPage()}
              disabled={query.isFetchingNextPage}
            >
              {query.isFetchingNextPage ? 'Đang tải…' : 'Tải thêm'}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
