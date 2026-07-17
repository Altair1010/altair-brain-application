import { z } from 'zod';
import { ITEM_TYPES } from '@/lib/constants';

export const searchInput = z.object({
  query: z.string().max(500).default(''),
  types: z.array(z.enum(ITEM_TYPES)).default([]),
  spaceIds: z.array(z.string()).default([]),
  tagIds: z.array(z.string()).default([]),
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
  sort: z.enum(['relevance', 'newest']).default('relevance'),
});

export type SearchInput = z.infer<typeof searchInput>;
