'use client';

import { useEffect, useRef, useState } from 'react';
import { searchAction } from '@/lib/actions/search';
import { TypeBadge } from '@/components/item/TypeBadge';
import { LoadingState } from '@/components/state/LoadingState';
import type { ITEM_TYPES } from '@/lib/constants';

type Props = {
  sourceId: string;
  onSelect: (targetId: string) => void;
  onClose: () => void;
};

type Result = { id: string; type: string; title: string; snippet?: string | null };

export function LinkSearch({ sourceId, onSelect, onClose }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Result[]>([]);
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      setLoading(true);
      try {
        const rows = await searchAction({ query, types: [], spaceIds: [], tagIds: [], sort: 'relevance' });
        setResults(rows.filter((r) => r.id !== sourceId));
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 200);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [query, sourceId]);

  return (
    <div className="mt-2 rounded-lg border border-border bg-background p-3 shadow-md">
      <div className="flex items-center gap-2">
        <input
          autoFocus
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm mục để liên kết…"
          className="flex-1 rounded-md border border-input bg-transparent px-3 py-1.5 text-sm outline-none focus:ring-1 focus:ring-ring"
        />
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-muted-foreground hover:text-foreground"
        >
          Đóng
        </button>
      </div>

      <div className="mt-2">
        {loading ? (
          <LoadingState rows={2} />
        ) : query.trim() && results.length === 0 ? (
          <p className="py-2 text-center text-xs text-muted-foreground">Không tìm thấy</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {results.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => onSelect(r.id)}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
                >
                  <TypeBadge type={r.type as (typeof ITEM_TYPES)[number]} />
                  <span className="truncate">{r.title || '(không tiêu đề)'}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
