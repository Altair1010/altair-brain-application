'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import {
  getFullSetting,
  upsertSetting,
  setApiKey,
  clearApiKey,
} from '@/lib/repo/setting';
import { updateSettingInput, setApiKeyInput } from '@/lib/validators/setting';

async function requireUserId(): Promise<string> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Chưa đăng nhập');
  return user.id;
}

export type SettingView = {
  email: string;
  aiMode: string;
  aiModel: string;
  aiDailyCap: number;
  hasApiKey: boolean;
  theme: string;
  showResurface: boolean;
};

export async function getSettingAction(): Promise<SettingView> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Chưa đăng nhập');

  const setting = await getFullSetting(user.id);
  return {
    email: user.email ?? '',
    aiMode: setting.aiMode,
    aiModel: setting.aiModel,
    aiDailyCap: setting.aiDailyCap,
    hasApiKey: setting.hasApiKey,
    theme: setting.theme,
    showResurface: setting.showResurface,
  };
}

export async function updateSettingAction(raw: unknown): Promise<{ ok: true }> {
  const input = updateSettingInput.parse(raw);
  const userId = await requireUserId();
  await upsertSetting(userId, input);
  return { ok: true };
}

export async function setApiKeyAction(raw: unknown): Promise<{ ok: true }> {
  const input = setApiKeyInput.parse(raw);
  const userId = await requireUserId();
  await setApiKey(userId, input.apiKey);
  return { ok: true };
}

export async function clearApiKeyAction(): Promise<{ ok: true }> {
  const userId = await requireUserId();
  await clearApiKey(userId);
  return { ok: true };
}

export async function logoutAction(): Promise<never> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
