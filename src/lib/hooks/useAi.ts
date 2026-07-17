'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  runAiAction,
  listSuggestionsAction,
  applySuggestionAction,
  rejectSuggestionAction,
  getAiModeAction,
} from '@/lib/actions/ai';

export function aiSuggestionsKey(itemId: string) {
  return ['ai-suggestions', itemId] as const;
}

export function useAiSuggestions(itemId: string, status?: string) {
  return useQuery({
    queryKey: [...aiSuggestionsKey(itemId), status],
    queryFn: () => listSuggestionsAction({ itemId, status }),
  });
}

export function useRunAi(itemId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (action: string) => runAiAction({ itemId, action }),
    onSuccess: () => qc.invalidateQueries({ queryKey: aiSuggestionsKey(itemId) }),
  });
}

export function useApplySuggestion(itemId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (suggestionId: string) => applySuggestionAction({ suggestionId }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: aiSuggestionsKey(itemId) });
      qc.invalidateQueries({ queryKey: ['item', itemId] });
    },
  });
}

export function useRejectSuggestion(itemId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (suggestionId: string) => rejectSuggestionAction({ suggestionId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: aiSuggestionsKey(itemId) }),
  });
}

export function useAiMode() {
  return useQuery({ queryKey: ['ai-mode'], queryFn: getAiModeAction });
}
