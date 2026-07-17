'use server';

import { createClient } from '@/lib/supabase/server';
import { runAi } from '@/lib/ai/run';
import {
  listSuggestionsForItem,
  applySuggestion,
  rejectSuggestion,
  type SuggestionRow,
} from '@/lib/repo/ai';
import { z } from 'zod';
import { AI_ACTIONS } from '@/lib/constants';
import { getSettingAiMode } from '@/lib/repo/setting';

async function requireUserId(): Promise<string> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Chưa đăng nhập');
  return user.id;
}

const runAiInput = z.object({
  itemId: z.string().min(1),
  action: z.enum(AI_ACTIONS),
});

export async function runAiAction(args: {
  itemId: string;
  action: string;
}): Promise<{ suggestionId: string }> {
  const userId = await requireUserId();
  const { itemId, action } = runAiInput.parse(args);
  return runAi(userId, action, itemId);
}

export async function listSuggestionsAction(args: {
  itemId: string;
  status?: string;
}): Promise<SuggestionRow[]> {
  const userId = await requireUserId();
  return listSuggestionsForItem(args.itemId, userId, args.status);
}

export async function applySuggestionAction(args: {
  suggestionId: string;
}): Promise<void> {
  const userId = await requireUserId();
  return applySuggestion(args.suggestionId, userId);
}

export async function rejectSuggestionAction(args: {
  suggestionId: string;
}): Promise<void> {
  const userId = await requireUserId();
  return rejectSuggestion(args.suggestionId, userId);
}

export async function getAiModeAction(): Promise<string> {
  const userId = await requireUserId();
  return getSettingAiMode(userId);
}
