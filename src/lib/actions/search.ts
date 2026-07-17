'use server';

import { createClient } from '@/lib/supabase/server';
import { searchItems, type SearchResultItem } from '@/lib/repo/search';
import { searchInput, type SearchInput } from '@/lib/validators/search';

async function requireUserId(): Promise<string> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Chưa đăng nhập');
  return user.id;
}

export async function searchAction(raw: SearchInput): Promise<SearchResultItem[]> {
  const input = searchInput.parse(raw);
  if (!input.query.trim()) return [];
  const userId = await requireUserId();
  return searchItems(userId, input);
}
