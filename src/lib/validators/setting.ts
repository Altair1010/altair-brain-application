import { z } from 'zod';
import { AI_MODES_ALLOWED_MVP, THEMES } from '@/lib/constants';

export const updateSettingInput = z.object({
  aiMode: z.enum(AI_MODES_ALLOWED_MVP).optional(),
  aiModel: z.string().optional(),
  aiDailyCap: z.number().int().min(0).optional(),
  theme: z.enum(THEMES).optional(),
  showResurface: z.boolean().optional(),
});
export type UpdateSettingInput = z.infer<typeof updateSettingInput>;

export const setApiKeyInput = z.object({
  apiKey: z.string().min(1),
});
export type SetApiKeyInput = z.infer<typeof setApiKeyInput>;
