'use client';

import { NotebookPen } from 'lucide-react';
import { ItemCard } from '@/components/item/ItemCard';
import { Button } from '@/components/ui/button';
import { LoadingState } from '@/components/state/LoadingState';
import { ErrorState } from '@/components/state/ErrorState';
import { useHome } from '@/lib/hooks/useHome';
import { useUiStore } from '@/store/ui';
import type { ITEM_TYPES } from '@/lib/constants';

type ItemType = (typeof ITEM_TYPES)[number];

type HomeItem = {
  id: string;
  type: string;
  title: string;
};

// Danh sách item của một section. ItemCard nhận type literal → cast từ String field DB.
function ItemList({ items }: { items: HomeItem[] }) {
  return (
    <div className="flex flex-col gap-3">
      {items.map((item) => (
        <ItemCard key={item.id} type={item.type as ItemType} title={item.title} />
      ))}
    </div>
  );
}

export default function HomePage() {
  const { data, isPending, isError, refetch } = useHome();
  const setCaptureOpen = useUiStore((s) => s.setCaptureOpen);

  return (
    <div className="flex flex-1 flex-col gap-6 overflow-y-auto p-6">
      <h1 className="font-heading text-2xl font-semibold">Trang chủ</h1>

      {isPending ? (
        <LoadingState rows={5} />
      ) : isError ? (
        <ErrorState onRetry={() => refetch()} />
      ) : (
        <>
          <section className="flex flex-col gap-3">
            <h2 className="text-sm font-medium text-muted-foreground">Hôm nay</h2>
            {data.todayItems.length > 0 ? (
              <ItemList items={data.todayItems} />
            ) : (
              <p className="text-sm text-muted-foreground">Không có gì hôm nay</p>
            )}
          </section>

          {data.recentItems.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-medium text-muted-foreground">Tiếp tục</h2>
              <ItemList items={data.recentItems} />
            </section>
          )}

          {data.pinnedItems.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-medium text-muted-foreground">Đã ghim</h2>
              <ItemList items={data.pinnedItems} />
            </section>
          )}

          {data.showResurface && (
            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-medium text-muted-foreground">Nhắc lại</h2>
              <p className="text-sm text-muted-foreground">Không có gì để nhắc lại</p>
            </section>
          )}

          <div className="pt-2">
            <Button variant="outline" size="sm" onClick={() => setCaptureOpen(true)}>
              <NotebookPen className="size-4" aria-hidden />
              Ghi chú ngày hôm nay
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
