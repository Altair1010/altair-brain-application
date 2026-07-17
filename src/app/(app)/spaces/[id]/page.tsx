'use client';

import { useState } from 'react';
import { use } from 'react';
import { ThreePane } from '@/components/layout/ThreePane';
import { LibraryList } from '@/components/library/LibraryList';
import { ItemDetail } from '@/components/item/ItemDetail';
import { useSpaces } from '@/lib/hooks/useInbox';

type Props = { params: Promise<{ id: string }> };

export default function SpaceDetailPage({ params }: Props) {
  const { id: spaceId } = use(params);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const spacesQuery = useSpaces();

  const space = spacesQuery.data?.find((s) => s.id === spaceId);
  const title = space?.name ?? 'Không gian';

  return (
    <ThreePane
      list={
        <>
          <div className="border-b border-border p-4">
            <h1 className="font-heading text-lg font-semibold">{title}</h1>
          </div>
          <LibraryList
            filters={{ space: spaceId }}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        </>
      }
    >
      <ItemDetail key={selectedId} itemId={selectedId} />
    </ThreePane>
  );
}
