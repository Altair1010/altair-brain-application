'use client';

import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  createSpaceAction,
  updateSpaceAction,
  deleteSpaceAction,
  removeItemFromSpaceAction,
  listSpaceItemsAction,
} from '@/lib/actions/space';
import { removeTagAction } from '@/lib/actions/item';

// Re-export useSpaces from useInbox (single source of truth for ['spaces'] key).
export { useSpaces } from '@/lib/hooks/useInbox';

const SPACES_KEY = ['spaces'] as const;

export function useCreateSpace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createSpaceAction,
    onSuccess: () => qc.invalidateQueries({ queryKey: SPACES_KEY }),
  });
}

export function useUpdateSpace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: updateSpaceAction,
    onSuccess: () => qc.invalidateQueries({ queryKey: SPACES_KEY }),
  });
}

export function useDeleteSpace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteSpaceAction({ id }),
    onSuccess: () => qc.invalidateQueries({ queryKey: SPACES_KEY }),
  });
}

export function useSpaceItems(spaceId: string) {
  return useInfiniteQuery({
    queryKey: ['spaceItems', spaceId] as const,
    queryFn: ({ pageParam }) =>
      listSpaceItemsAction({ spaceId, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useRemoveItemFromSpace() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: removeItemFromSpaceAction,
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['spaceItems', vars.spaceId] });
      qc.invalidateQueries({ queryKey: ['item', vars.itemId] });
    },
  });
}

export function useRemoveTag() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: removeTagAction,
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['item', vars.itemId] });
    },
  });
}
