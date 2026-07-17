'use client';

import { Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/state/ErrorState';
import { SuggestionCard } from '@/components/ai/SuggestionCard';
import { useRunAi, useAiSuggestions, useApplySuggestion, useRejectSuggestion } from '@/lib/hooks/useAi';

type AiPanelProps = {
  itemId: string;
  /** Skips render entirely when aiMode === 'OFF'. Caller must check. */
};

const AI_BUTTONS: { action: string; label: string }[] = [
  { action: 'SUMMARIZE', label: 'Tóm tắt' },
  { action: 'SUGGEST_TAGS', label: 'Gợi ý tag' },
  { action: 'SUGGEST_LINKS', label: 'Gợi ý liên kết' },
  { action: 'SUGGEST_SPACE', label: 'Gợi ý Space' },
];

export function AiPanel({ itemId }: AiPanelProps) {
  const runAi = useRunAi(itemId);
  const suggestions = useAiSuggestions(itemId, 'PENDING');
  const applyMutation = useApplySuggestion(itemId);
  const rejectMutation = useRejectSuggestion(itemId);

  function handleRun(action: string) {
    runAi.mutate(action, {
      onError: (err) => {
        const msg = err instanceof Error ? err.message : String(err);
        toast.error(`AI lỗi: ${msg}`);
      },
    });
  }

  function handleAccept(suggestionId: string) {
    applyMutation.mutate(suggestionId, {
      onSuccess: () => toast('Đã áp dụng đề xuất AI.'),
      onError: () => toast.error('Không áp dụng được.'),
    });
  }

  function handleReject(suggestionId: string) {
    rejectMutation.mutate(suggestionId, {
      onError: () => toast.error('Không từ chối được.'),
    });
  }

  return (
    <div data-testid="ai-panel" className="flex flex-col gap-3 border-t border-border pt-3">
      <div className="flex items-center gap-2">
        <Sparkles className="size-4 text-muted-foreground" />
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          AI
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        {AI_BUTTONS.map(({ action, label }) => (
          <Button
            key={action}
            size="sm"
            variant="outline"
            disabled={runAi.isPending}
            onClick={() => handleRun(action)}
            data-testid={`ai-btn-${action.toLowerCase()}`}
          >
            {label}
          </Button>
        ))}
      </div>

      {suggestions.isError && (
        <ErrorState onRetry={() => suggestions.refetch()} />
      )}

      {suggestions.data && suggestions.data.length > 0 && (
        <div className="flex flex-col gap-2">
          {suggestions.data.map((s) => (
            <SuggestionCard
              key={s.id}
              suggestion={s}
              onAccept={handleAccept}
              onReject={handleReject}
              isPending={applyMutation.isPending || rejectMutation.isPending}
            />
          ))}
        </div>
      )}
    </div>
  );
}
