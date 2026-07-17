'use client';

import { useState } from 'react';
import { SpaceChip } from '@/components/item/SpaceChip';
import { useSpaces } from '@/lib/hooks/useInbox';
import { useAssignSpace } from '@/lib/hooks/useInbox';
import { useRemoveItemFromSpace } from '@/lib/hooks/useSpaces';

type AssignedSpace = { spaceId: string; space: { id: string; name: string; color: string; icon: string } };

type SpaceSelectorProps = {
  itemId: string;
  assigned: AssignedSpace[];
};

export function SpaceSelector({ itemId, assigned }: SpaceSelectorProps) {
  const [open, setOpen] = useState(false);
  const spacesQuery = useSpaces();
  const assignSpace = useAssignSpace();
  const removeSpace = useRemoveItemFromSpace();

  const assignedIds = new Set(assigned.map((a) => a.spaceId));
  const available = (spacesQuery.data ?? []).filter((s) => !assignedIds.has(s.id));

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {assigned.map((a) => (
        <SpaceChip
          key={a.spaceId}
          name={a.space.name}
          color={a.space.color}
          onRemove={() =>
            removeSpace.mutate({ itemId, spaceId: a.spaceId })
          }
        />
      ))}

      {available.length > 0 && (
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="rounded-full border border-dashed border-border px-2 py-0.5 text-xs text-muted-foreground hover:border-foreground"
          >
            + Space
          </button>
          {open && (
            <div className="absolute left-0 top-full z-10 mt-1 flex flex-col gap-0.5 rounded-md border border-border bg-card p-1 shadow-md">
              {available.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    assignSpace.mutate({ itemId, spaceId: s.id });
                    setOpen(false);
                  }}
                  className="flex items-center gap-2 rounded px-2 py-1 text-left text-sm hover:bg-muted"
                >
                  <span
                    className="inline-block size-2.5 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  {s.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
