'use server';

import { createClient } from '@/lib/supabase/server';
import {
  listTodayItems,
  listPinnedItems,
  listRecentItems,
} from '@/lib/repo/item';
import { getFullSetting } from '@/lib/repo/setting';

async function requireUserId(): Promise<string> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Chưa đăng nhập');
  return user.id;
}

export async function getHomeDataAction() {
  const userId = await requireUserId();
  const [todayItems, pinnedItems, recentItems, setting] = await Promise.all([
    listTodayItems(userId),
    listPinnedItems(userId),
    listRecentItems(userId),
    getFullSetting(userId),
  ]);
  return {
    todayItems,
    pinnedItems,
    recentItems,
    showResurface: setting.showResurface,
  };
}
