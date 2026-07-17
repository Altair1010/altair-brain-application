'use client';

import { useState } from 'react';
import { ThreePane } from '@/components/layout/ThreePane';
import { LibraryFilters } from '@/components/library/LibraryFilters';
import { LibraryList } from '@/components/library/LibraryList';
import { ItemDetail } from '@/components/item/ItemDetail';
import { useUiStore } from '@/store/ui';

// Thư viện (M5b): 3-pane = filter + list ảo hoá | detail autosave + wiki-link.
export default function LibraryPage() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const filters = useUiStore((s) => s.filters);

  return (
    <ThreePane
      list={
        <>
          <LibraryFilters />
          <LibraryList
            filters={filters}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        </>
      }
    >
      {/* key reset toàn bộ state detail khi đổi mục (bắt buộc). */}
      <ItemDetail key={selectedId} itemId={selectedId} />
    </ThreePane>
  );
}
