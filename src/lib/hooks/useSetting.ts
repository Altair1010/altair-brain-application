'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  getSettingAction,
  updateSettingAction,
  setApiKeyAction,
  clearApiKeyAction,
  logoutAction,
  type SettingView,
} from '@/lib/actions/setting';
import type { UpdateSettingInput } from '@/lib/validators/setting';

const SETTING_KEY = ['setting'] as const;

export function useSetting() {
  return useQuery({ queryKey: SETTING_KEY, queryFn: getSettingAction });
}

export function useUpdateSetting() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateSettingInput) => updateSettingAction(input),
    onMutate: async (input) => {
      await qc.cancelQueries({ queryKey: SETTING_KEY });
      const prev = qc.getQueryData<SettingView>(SETTING_KEY);
      qc.setQueryData<SettingView>(SETTING_KEY, (old) =>
        old ? { ...old, ...input } : old,
      );
      return { prev };
    },
    onError: (_err, _input, ctx) => {
      if (ctx?.prev) qc.setQueryData(SETTING_KEY, ctx.prev);
    },
    onSuccess: () => {
      toast.success('Đã lưu');
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: SETTING_KEY });
    },
  });
}

export function useSetApiKey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (apiKey: string) => setApiKeyAction({ apiKey }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: SETTING_KEY });
      toast.success('Đã lưu API key');
    },
  });
}

export function useClearApiKey() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => clearApiKeyAction(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: SETTING_KEY });
      toast.success('Đã xoá API key');
    },
  });
}

export function useLogout() {
  return useMutation({
    mutationFn: () => logoutAction(),
  });
}
