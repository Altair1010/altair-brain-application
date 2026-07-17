// src/lib/repo/setting.ts — NGUỒN DUY NHẤT gọi prisma.setting.*.
import { prisma } from '@/lib/db';
import { AI_DEFAULT_DAILY_CAP } from '@/lib/constants';

/** Đọc Setting.aiMode của user; nếu chưa có row → 'ON_DEMAND' (schema default). */
export async function getSettingAiMode(userId: string): Promise<string> {
  const row = await prisma.setting.findFirst({
    where: { userId },
    select: { aiMode: true },
  });
  return row?.aiMode ?? 'ON_DEMAND';
}

export type FullSetting = {
  aiMode: string;
  aiModel: string;
  aiDailyCap: number;
  hasApiKey: boolean;
  theme: string;
  showResurface: boolean;
};

/** Đọc đầy đủ Setting cho AI pipeline; trả defaults nếu chưa có row. */
export async function getFullSetting(userId: string): Promise<FullSetting> {
  const row = await prisma.setting.findFirst({
    where: { userId },
    select: {
      aiMode: true,
      aiModel: true,
      aiDailyCap: true,
      hasApiKey: true,
      theme: true,
      showResurface: true,
    },
  });
  return {
    aiMode: row?.aiMode ?? 'ON_DEMAND',
    aiModel: row?.aiModel ?? '',
    aiDailyCap: row?.aiDailyCap ?? AI_DEFAULT_DAILY_CAP,
    hasApiKey: row?.hasApiKey ?? false,
    theme: row?.theme ?? 'DARK',
    showResurface: row?.showResurface ?? false,
  };
}

export type SettingPatch = {
  aiMode?: string;
  aiModel?: string;
  aiDailyCap?: number;
  theme?: string;
  showResurface?: boolean;
};

/** Ghi các trường Setting không nhạy cảm (không bao gồm apiKey). */
export async function upsertSetting(userId: string, patch: SettingPatch): Promise<void> {
  await prisma.setting.upsert({
    where: { userId },
    update: patch,
    create: { userId, ...patch },
  });
}

/** Lưu API key + bật cờ hasApiKey. */
export async function setApiKey(userId: string, key: string): Promise<void> {
  await prisma.setting.upsert({
    where: { userId },
    update: { apiKey: key, hasApiKey: true },
    create: { userId, apiKey: key, hasApiKey: true },
  });
}

/** Xóa API key + tắt cờ hasApiKey. */
export async function clearApiKey(userId: string): Promise<void> {
  await prisma.setting.upsert({
    where: { userId },
    update: { apiKey: null, hasApiKey: false },
    create: { userId },
  });
}

/**
 * Đọc API key thô — CHỈ dùng nội bộ (Edge Function / service path).
 * KHÔNG BAO GIỜ expose qua GET action.
 */
export async function getApiKey(userId: string): Promise<string | null> {
  const row = await prisma.setting.findFirst({
    where: { userId },
    select: { apiKey: true },
  });
  return row?.apiKey ?? null;
}

// ---------------------------------------------------------------------------
// M12 Backup — dump helper (một dòng / user; apiKey loại ở tầng backup.ts)
// ---------------------------------------------------------------------------

/** Dump Setting của user cho export (null nếu chưa có row). */
export function dumpSetting(userId: string) {
  return prisma.setting.findFirst({ where: { userId } });
}
