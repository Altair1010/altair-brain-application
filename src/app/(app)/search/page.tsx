'use client';

import { useState, useCallback } from 'react';
import { Search } from 'lucide-react';
import { EmptyState } from '@/components/state/EmptyState';
import { LoadingState } from '@/components/state/LoadingState';
import { ErrorState } from '@/components/state/ErrorState';
import { TypeBadge } from '@/components/item/TypeBadge';
import { SpaceChip } from '@/components/item/SpaceChip';
import { TagChip } from '@/components/item/TagChip';
import { useSearch } from '@/lib/hooks/useSearch';
import { useSpaces } from '@/lib/hooks/useInbox';
import { useTags } from '@/lib/hooks/useLibrary';
import { ITEM_TYPES } from '@/lib/constants';
import type { SearchInput } from '@/lib/validators/search';

type FilterState = Omit<SearchInput, 'query'>;

const DEFAULT_FILTERS: FilterState = {
  types: [],
  spaceIds: [],
  tagIds: [],
  fromDate: undefined,
  toDate: undefined,
  sort: 'relevance',
};

function SnippetHighlight({ html }: { html: string }) {
  return (
    <span
      className="text-xs text-muted-foreground [&_b]:text-foreground [&_b]:font-medium"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const { data, isLoading, isError, refetch } = useSearch({ query, ...filters });
  const { data: spaces = [] } = useSpaces();
  const { data: tags = [] } = useTags();

  const toggleType = useCallback((type: (typeof ITEM_TYPES)[number]) => {
    setFilters((f) => ({
      ...f,
      types: f.types.includes(type) ? f.types.filter((t) => t !== type) : [...f.types, type],
    }));
  }, []);

  const toggleSpace = useCallback((id: string) => {
    setFilters((f) => ({
      ...f,
      spaceIds: f.spaceIds.includes(id) ? f.spaceIds.filter((s) => s !== id) : [...f.spaceIds, id],
    }));
  }, []);

  const toggleTag = useCallback((id: string) => {
    setFilters((f) => ({
      ...f,
      tagIds: f.tagIds.includes(id) ? f.tagIds.filter((t) => t !== id) : [...f.tagIds, id],
    }));
  }, []);

  const trimmed = query.trim();
  const hasResults = data && data.length > 0;

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      {/* Header + search input */}
      <div className="border-b border-border p-4 space-y-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <input
            autoFocus
            type="text"
            placeholder="Gõ để tìm..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-accent/50"
            aria-label="Ô tìm kiếm"
          />
        </div>

        {/* Type filter */}
        <div className="flex flex-wrap gap-2">
          {ITEM_TYPES.map((type) => (
            <button
              key={type}
              onClick={() => toggleType(type)}
              data-active={filters.types.includes(type)}
              className="rounded-full border border-border px-3 py-1 text-xs transition-colors data-[active=true]:border-accent data-[active=true]:bg-accent/15 data-[active=true]:text-accent hover:border-muted-foreground"
            >
              <TypeBadge type={type} />
            </button>
          ))}
        </div>

        {/* Space filter */}
        {spaces.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {spaces.map((s) => (
              <button
                key={s.id}
                onClick={() => toggleSpace(s.id)}
                data-active={filters.spaceIds.includes(s.id)}
                className="data-[active=true]:ring-2 data-[active=true]:ring-accent/50 rounded-full"
              >
                <SpaceChip name={s.name} color={s.color} />
              </button>
            ))}
          </div>
        )}

        {/* Tag filter */}
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {tags.map((t) => (
              <button
                key={t.id}
                onClick={() => toggleTag(t.id)}
                data-active={filters.tagIds.includes(t.id)}
                className="data-[active=true]:ring-2 data-[active=true]:ring-accent/50 rounded-full"
              >
                <TagChip name={t.name} />
              </button>
            ))}
          </div>
        )}

        {/* Sort toggle */}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>Sắp xếp:</span>
          <button
            onClick={() => setFilters((f) => ({ ...f, sort: 'relevance' }))}
            className={filters.sort === 'relevance' ? 'text-foreground font-medium' : 'hover:text-foreground'}
          >
            Liên quan
          </button>
          <span>·</span>
          <button
            onClick={() => setFilters((f) => ({ ...f, sort: 'newest' }))}
            className={filters.sort === 'newest' ? 'text-foreground font-medium' : 'hover:text-foreground'}
          >
            Mới nhất
          </button>
        </div>
      </div>

      {/* Results */}
      <div className="flex flex-1 flex-col overflow-y-auto">
        {!trimmed && (
          <EmptyState icon={Search} message="Gõ để tìm trong thư viện." />
        )}
        {trimmed && isLoading && <LoadingState rows={5} />}
        {trimmed && isError && (
          <ErrorState message="Lỗi khi tìm kiếm." onRetry={() => refetch()} />
        )}
        {trimmed && !isLoading && !isError && !hasResults && (
          <EmptyState
            icon={Search}
            message={`Không tìm thấy kết quả cho "${trimmed}". Thử bỏ bớt filter.`}
          />
        )}
        {hasResults && (
          <ul className="flex flex-col gap-2 p-4">
            {data.map((item) => (
              <li
                key={item.id}
                className="flex flex-col gap-1 rounded-xl border border-border p-4 hover:border-muted-foreground/50 transition-colors"
              >
                <div className="flex items-center gap-2">
                  <TypeBadge type={item.type as (typeof ITEM_TYPES)[number]} />
                  <span className="text-xs text-muted-foreground">
                    {new Date(item.createdAt).toLocaleDateString('vi-VN')}
                  </span>
                </div>
                <p className="text-sm font-medium">{item.title || '(chưa có tiêu đề)'}</p>
                {item.headline && <SnippetHighlight html={item.headline} />}
                {item.spaces.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {item.spaces.map((s) => (
                      <SpaceChip key={s.spaceId} name={s.name} color={s.color} />
                    ))}
                  </div>
                )}
                {item.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {item.tags.map((t) => (
                      <TagChip key={t.tagId} name={t.name} />
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
