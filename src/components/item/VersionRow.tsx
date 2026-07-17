'use client';

import { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { vi } from 'date-fns/locale';
import { diffLines } from 'diff';
import type { VersionSummary } from '@/lib/repo/version';

type Props = {
  version: VersionSummary;
  currentPlainText: string;
  onRestore: (versionId: string) => void;
};

export function VersionRow({ version, currentPlainText, onRestore }: Props) {
  const [expanded, setExpanded] = useState(false);

  const timeAgo = formatDistanceToNow(new Date(version.createdAt), {
    addSuffix: true,
    locale: vi,
  });

  const diff = expanded ? diffLines(currentPlainText, version.plainText) : null;

  return (
    <div className="rounded-lg border border-border px-3 py-2 text-sm">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setExpanded((p) => !p)}
          className="flex-1 text-left text-muted-foreground hover:text-foreground"
        >
          <span className="font-medium text-foreground">{version.reason}</span>
          <span className="ml-2 text-xs">{timeAgo}</span>
        </button>

        {version.authorKind === 'AI_APPLIED' && (
          <span className="rounded-full bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-700 dark:bg-purple-900 dark:text-purple-300">
            AI
          </span>
        )}

        <button
          type="button"
          onClick={() => onRestore(version.id)}
          className="rounded-md px-2 py-1 text-xs hover:bg-accent"
        >
          Khôi phục
        </button>
      </div>

      {expanded && diff && (
        <div className="mt-2 overflow-auto rounded-md bg-muted p-2 font-mono text-xs">
          {diff.map((part, i) => (
            <span
              key={i}
              className={
                part.added
                  ? 'text-green-600 dark:text-green-400'
                  : part.removed
                    ? 'text-red-500 line-through dark:text-red-400'
                    : 'text-muted-foreground'
              }
            >
              {part.value}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
