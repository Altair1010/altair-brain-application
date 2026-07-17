'use client';

import { ITEM_TYPES, ITEM_STATUSES } from '@/lib/constants';
import { useUiStore, type LibraryFilters } from '@/store/ui';
import { useSpaces, useTags } from '@/lib/hooks/useLibrary';

type ItemType = (typeof ITEM_TYPES)[number];
type ItemStatus = (typeof ITEM_STATUSES)[number];

const TYPE_LABELS: Record<ItemType, string> = {
  NOTE: 'Ghi chú',
  TASK: 'Công việc',
  EVENT: 'Sự kiện',
  LINK: 'Liên kết',
};

const STATUS_LABELS: Record<ItemStatus, string> = {
  INBOX: 'Hộp thư',
  FILED: 'Đã sắp',
  ARCHIVED: 'Lưu trữ',
};

const selectClass =
  'w-full rounded-md border border-border bg-surface px-2 py-1.5 text-sm text-foreground';

// Filter thư viện — native <select> (Playwright không drive được portal overlay ở đây).
// Đọc/ghi useUiStore filters. space/tag từ DB (không hard-code).
export function LibraryFilters() {
  const filters = useUiStore((s) => s.filters);
  const setFilters = useUiStore((s) => s.setFilters);
  const spaces = useSpaces().data ?? [];
  const tags = useTags().data ?? [];

  function patch(next: Partial<LibraryFilters>) {
    setFilters({ ...filters, ...next });
  }

  return (
    <div className="flex flex-col gap-2 border-b border-border p-3">
      <select
        data-testid="filter-type"
        className={selectClass}
        value={filters.type ?? ''}
        onChange={(e) =>
          patch({ type: (e.target.value || undefined) as ItemType | undefined })
        }
      >
        <option value="">Tất cả loại</option>
        {ITEM_TYPES.map((t) => (
          <option key={t} value={t}>
            {TYPE_LABELS[t]}
          </option>
        ))}
      </select>

      <select
        data-testid="filter-status"
        className={selectClass}
        value={filters.status ?? ''}
        onChange={(e) =>
          patch({ status: (e.target.value || undefined) as ItemStatus | undefined })
        }
      >
        <option value="">Tất cả trạng thái</option>
        {ITEM_STATUSES.map((s) => (
          <option key={s} value={s}>
            {STATUS_LABELS[s]}
          </option>
        ))}
      </select>

      <select
        data-testid="filter-space"
        className={selectClass}
        value={filters.space ?? ''}
        onChange={(e) => patch({ space: e.target.value || undefined })}
      >
        <option value="">Tất cả không gian</option>
        {spaces.map((sp) => (
          <option key={sp.id} value={sp.id}>
            {sp.name}
          </option>
        ))}
      </select>

      <select
        data-testid="filter-tag"
        className={selectClass}
        value={filters.tag ?? ''}
        onChange={(e) => patch({ tag: e.target.value || undefined })}
      >
        <option value="">Tất cả thẻ</option>
        {tags.map((tg) => (
          <option key={tg.id} value={tg.id}>
            {tg.name}
          </option>
        ))}
      </select>
    </div>
  );
}
