'use client';

import { useEffect, useRef, useState } from 'react';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  listLibraryAction,
  listTagsAction,
  getItemAction,
} from '@/lib/actions/item';
import { createManualLinkAction, listLinksAction, listLinksInAction, deleteLinkAction } from '@/lib/actions/link';
import { listVersionsAction, restoreVersionAction } from '@/lib/actions/version';
import type { LibraryFilters } from '@/store/ui';

// Server state = TanStack Query (M5b Library). Key gốc để invalidate.
export const LIBRARY_KEY = ['library'] as const;

// List Library theo cursor, filter type/space/tag/status. Reuse useSpaces từ useInbox.
export { useSpaces } from '@/lib/hooks/useInbox';

export function useLibraryItems(filters: LibraryFilters) {
  return useInfiniteQuery({
    queryKey: ['library', filters] as const,
    queryFn: ({ pageParam }) =>
      listLibraryAction({ ...filters, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

export function useTags() {
  return useQuery({ queryKey: ['tags'], queryFn: () => listTagsAction() });
}

export function useItem(id: string | null) {
  return useQuery({
    queryKey: ['item', id],
    queryFn: () => getItemAction({ id: id! }),
    enabled: !!id,
  });
}

export function useItemLinks(id: string | null) {
  return useQuery({
    queryKey: ['links', id],
    queryFn: () => listLinksAction({ id: id! }),
    enabled: !!id,
  });
}

export function useCreateLink() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createManualLinkAction,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['links'] }),
  });
}

export function useLinksIn(id: string | null) {
  return useQuery({
    queryKey: ['links-in', id],
    queryFn: () => listLinksInAction({ id: id! }),
    enabled: !!id,
  });
}

export function useDeleteLink() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (linkId: string) => deleteLinkAction({ id: linkId }),
    onSuccess: (_data, _vars, ctx) => {
      qc.invalidateQueries({ queryKey: ['links'] });
      qc.invalidateQueries({ queryKey: ['links-in'] });
    },
  });
}

export function useVersionHistory(id: string | null) {
  return useQuery({
    queryKey: ['versions', id],
    queryFn: () => listVersionsAction({ itemId: id! }),
    enabled: !!id,
  });
}

export function useRestoreVersion(id: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ versionId, reason }: { versionId: string; reason: string }) =>
      restoreVersionAction({ itemId: id!, versionId, reason }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['versions', id] });
      qc.invalidateQueries({ queryKey: ['item', id] });
    },
  });
}

type AutosavePatch = { content: string; plainText: string };
type AutosaveStatus = 'idle' | 'saving' | 'saved';

// Autosave 800ms trailing debounce. Timer + pending patch giữ ở ref → không re-render mỗi ký tự.
// flush() PATCH ngay nếu còn patch treo; cleanup flush khi unmount / đổi id.
export function useAutosave(id: string | null) {
  const qc = useQueryClient();
  const [status, setStatus] = useState<AutosaveStatus>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<AutosavePatch | null>(null);
  const idRef = useRef(id);
  idRef.current = id;

  async function send() {
    const patch = pending.current;
    const targetId = idRef.current;
    if (!patch || !targetId) return;
    pending.current = null;
    setStatus('saving');
    try {
      await fetch('/api/item/' + targetId, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(patch),
      });
      setStatus('saved');
      qc.invalidateQueries({ queryKey: LIBRARY_KEY });
      qc.invalidateQueries({ queryKey: ['item', targetId] });
    } catch {
      setStatus('idle');
    }
  }

  function save(patch: AutosavePatch) {
    pending.current = patch;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      void send();
    }, 800);
  }

  function flush() {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (pending.current) void send();
  }

  // Flush khi đổi id hoặc unmount (không bỏ mất chỉnh sửa treo).
  useEffect(() => {
    return () => {
      if (timer.current) {
        clearTimeout(timer.current);
        timer.current = null;
      }
      if (pending.current) void send();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  return { save, status, flush };
}

type SaveVersionArgs = { content: string; plainText: string; reason: string };

// Lưu bản thủ công: forceVersion:true + reason non-empty → server luôn snapshot.
export function useSaveVersion(id: string | null) {
  const qc = useQueryClient();
  return async ({ content, plainText, reason }: SaveVersionArgs) => {
    if (!id) return;
    await fetch('/api/item/' + id, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content, plainText, forceVersion: true, reason }),
    });
    qc.invalidateQueries({ queryKey: LIBRARY_KEY });
    qc.invalidateQueries({ queryKey: ['item', id] });
  };
}
