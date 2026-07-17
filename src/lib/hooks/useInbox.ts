'use client';

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  listInboxAction,
  listSpacesAction,
  setItemStatusAction,
  softDeleteAction,
  restoreAction,
  assignSpaceAction,
  addTagAction,
} from '@/lib/actions/item';

// Server state = TanStack Query (F3 Inbox). Key gốc để capture invalidate.
export const INBOX_KEY = ['inbox'] as const;

// List INBOX theo cursor 50/page. aiMode kèm mỗi trang → đọc từ trang đầu.
export function useInboxItems() {
  return useInfiniteQuery({
    queryKey: INBOX_KEY,
    queryFn: ({ pageParam }) => listInboxAction({ cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

// Danh sách Space từ DB (F3: không hard-code). Fetch 1 lần ở page, truyền xuống row.
export function useSpaces() {
  return useQuery({ queryKey: ['spaces'], queryFn: () => listSpacesAction() });
}

// Mọi mutation Inbox invalidate cùng key → list tự làm mới.
function useInboxMutation<TArgs>(fn: (args: TArgs) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => qc.invalidateQueries({ queryKey: INBOX_KEY }),
  });
}

export function useSetItemStatus() {
  return useInboxMutation(setItemStatusAction);
}
export function useSoftDelete() {
  return useInboxMutation(softDeleteAction);
}
export function useRestore() {
  return useInboxMutation(restoreAction);
}
export function useAssignSpace() {
  return useInboxMutation(assignSpaceAction);
}
export function useAddTag() {
  return useInboxMutation(addTagAction);
}
