'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import type { SuggestionRow } from '@/lib/repo/ai';

type SuggestionCardProps = {
  suggestion: SuggestionRow;
  onAccept: (id: string) => void;
  onReject: (id: string) => void;
  isPending?: boolean;
};

function renderPayload(action: string, payload: string): React.ReactNode {
  try {
    const p = JSON.parse(payload) as unknown;
    if (action === 'SUMMARIZE') {
      const d = p as { summary: string };
      return <p className="text-sm text-foreground">{d.summary}</p>;
    }
    if (action === 'SUGGEST_TAGS') {
      const d = p as { tags: string[] };
      return (
        <div className="flex flex-wrap gap-1">
          {d.tags.map((t) => (
            <span key={t} className="rounded bg-muted px-2 py-0.5 text-xs font-medium">
              #{t}
            </span>
          ))}
        </div>
      );
    }
    if (action === 'SUGGEST_SPACE') {
      const d = p as { spaceId: string | null; reason: string };
      return (
        <p className="text-sm">
          {d.spaceId ? `Space ID: ${d.spaceId}` : 'Không cần gán Space'} — {d.reason}
        </p>
      );
    }
    if (action === 'SUGGEST_LINKS') {
      const d = p as { links: { targetId: string; reason: string }[] };
      if (d.links.length === 0) return <p className="text-sm text-muted-foreground">Không tìm thấy liên kết liên quan.</p>;
      return (
        <ul className="flex flex-col gap-1">
          {d.links.map((l) => (
            <li key={l.targetId} className="text-sm">
              <span className="font-mono text-xs text-muted-foreground">{l.targetId}</span>
              {' — '}
              {l.reason}
            </li>
          ))}
        </ul>
      );
    }
  } catch {
    // noop
  }
  return <p className="text-sm text-muted-foreground">{payload}</p>;
}

const ACTION_LABELS: Record<string, string> = {
  SUMMARIZE: 'Tóm tắt',
  SUGGEST_TAGS: 'Gợi ý tag',
  SUGGEST_LINKS: 'Gợi ý liên kết',
  SUGGEST_SPACE: 'Gợi ý Space',
};

export function SuggestionCard({ suggestion, onAccept, onReject, isPending }: SuggestionCardProps) {
  const [busy, setBusy] = useState(false);

  async function handleAccept() {
    setBusy(true);
    try {
      onAccept(suggestion.id);
    } finally {
      setBusy(false);
    }
  }

  async function handleReject() {
    setBusy(true);
    try {
      onReject(suggestion.id);
    } finally {
      setBusy(false);
    }
  }

  if (isPending) return <Skeleton className="h-20 w-full" />;

  return (
    <div
      data-testid="suggestion-card"
      className="flex flex-col gap-2 rounded-lg border border-border bg-card p-3"
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {ACTION_LABELS[suggestion.action] ?? suggestion.action}
      </p>
      {renderPayload(suggestion.action, suggestion.payload)}
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={busy}
          onClick={handleAccept}
          data-testid="suggestion-accept"
        >
          Chấp nhận
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={busy}
          onClick={handleReject}
          data-testid="suggestion-reject"
        >
          Bỏ
        </Button>
      </div>
    </div>
  );
}
