'use client';

import { useEffect, useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { EmptyState } from '@/components/state/EmptyState';
import { LoadingState } from '@/components/state/LoadingState';
import { ErrorState } from '@/components/state/ErrorState';
import { TypeBadge } from '@/components/item/TypeBadge';
import { cn } from '@/lib/utils';
import { useLibraryItems } from '@/lib/hooks/useLibrary';
import type { LibraryFilters } from '@/store/ui';
import type { ITEM_TYPES } from '@/lib/constants';

type ItemType = (typeof ITEM_TYPES)[number];

type LibraryListProps = {
  filters: LibraryFilters;
  selectedId: string | null;
  onSelect: (id: string) => void;
};

const ROW_HEIGHT = 56;

// Danh sách thư viện ảo hoá (@tanstack/react-virtual) trên items phẳng từ các trang.
// 3 state bắt buộc. hasNextPage → nạp thêm khi chạm hàng ảo cuối.
export function LibraryList({ filters, selectedId, onSelect }: LibraryListProps) {
  const query = useLibraryItems(filters);
  const parentRef = useRef<HTMLDivElement>(null);

  const items = query.data?.pages.flatMap((p) => p.items) ?? [];

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 8,
  });

  const virtualRows = virtualizer.getVirtualItems();
  const last = virtualRows[virtualRows.length - 1];

  // Nạp thêm khi hàng ảo cuối chạm cuối danh sách.
  useEffect(() => {
    if (
      last &&
      last.index >= items.length - 1 &&
      query.hasNextPage &&
      !query.isFetchingNextPage
    ) {
      query.fetchNextPage();
    }
  }, [last, items.length, query]);

  if (query.isPending) return <LoadingState rows={6} />;
  if (query.isError) return <ErrorState onRetry={() => query.refetch()} />;
  if (items.length === 0) return <EmptyState message="Chưa có mục nào" />;

  return (
    <div ref={parentRef} className="flex-1 overflow-y-auto">
      <div
        style={{ height: virtualizer.getTotalSize(), position: 'relative', width: '100%' }}
      >
        {virtualRows.map((row) => {
          const item = items[row.index];
          const selected = item.id === selectedId;
          return (
            <button
              key={item.id}
              type="button"
              data-testid="library-row"
              onClick={() => onSelect(item.id)}
              className={cn(
                'absolute left-0 top-0 flex w-full items-center gap-2 border-b border-border px-3 text-left',
                selected ? 'bg-accent/10' : 'hover:bg-muted',
              )}
              style={{
                height: row.size,
                transform: `translateY(${row.start}px)`,
              }}
            >
              <TypeBadge type={item.type as ItemType} />
              <span className="truncate text-sm">
                {item.title || '(không tiêu đề)'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
