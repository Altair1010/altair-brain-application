'use client';

import { useQuery } from '@tanstack/react-query';
import { getHomeDataAction } from '@/lib/actions/home';

// Server state = TanStack Query (M12 T9 Home).
export const HOME_KEY = ['home'] as const;

export function useHome() {
  return useQuery({ queryKey: HOME_KEY, queryFn: () => getHomeDataAction() });
}
