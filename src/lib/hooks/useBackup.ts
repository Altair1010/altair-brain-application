'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  exportUserAction,
  importUserAction,
  listExportsAction,
  resetUserAction,
} from '@/lib/actions/backup';

const EXPORTS_KEY = ['exports'] as const;

// Mọi query đọc dữ liệu item cần làm mới sau import/reset.
const ITEM_KEYS = [
  ['inbox'],
  ['library'],
  ['tasks'],
  ['calendar'],
  ['search'],
  ['home'],
] as const;

export function useExports() {
  return useQuery({
    queryKey: EXPORTS_KEY,
    queryFn: () => listExportsAction(),
  });
}

export function useExportUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => exportUserAction(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EXPORTS_KEY });
      toast.success('Đã tạo bản sao lưu');
    },
  });
}

export function useImportUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (formData: FormData) => importUserAction(formData),
    onSuccess: (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      qc.invalidateQueries({ queryKey: EXPORTS_KEY });
      for (const key of ITEM_KEYS) {
        qc.invalidateQueries({ queryKey: key });
      }
      toast.success('Đã khôi phục dữ liệu từ backup');
    },
  });
}

export function useResetUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { confirmName: string }) => resetUserAction(args),
    onSuccess: (res) => {
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      qc.invalidateQueries({ queryKey: EXPORTS_KEY });
      for (const key of ITEM_KEYS) {
        qc.invalidateQueries({ queryKey: key });
      }
      toast.warning('Đã xoá toàn bộ dữ liệu (đã tự sao lưu trước khi xoá)');
    },
  });
}
