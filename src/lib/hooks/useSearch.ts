'use client';

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { searchAction } from '@/lib/actions/search';
import type { SearchInput } from '@/lib/validators/search';

export function useSearch(params: Omit<SearchInput, 'query'> & { query: string }) {
  const [debouncedQuery, setDebouncedQuery] = useState(params.query);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(params.query), 200);
    return () => clearTimeout(t);
  }, [params.query]);

  const trimmed = debouncedQuery.trim();

  return useQuery({
    queryKey: ['search', trimmed, params.types, params.spaceIds, params.tagIds, params.fromDate, params.toDate, params.sort],
    queryFn: () =>
      searchAction({
        query: trimmed,
        types: params.types,
        spaceIds: params.spaceIds,
        tagIds: params.tagIds,
        fromDate: params.fromDate,
        toDate: params.toDate,
        sort: params.sort,
      }),
    enabled: trimmed.length > 0,
    staleTime: 30_000,
  });
}
