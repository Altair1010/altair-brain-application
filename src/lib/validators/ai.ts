import { z } from 'zod';
import { AI_ACTIONS } from '@/lib/constants';
import type { AiAction } from '@/lib/ai/prompts';

export const aiActionInput = z.object({
  action: z.enum(AI_ACTIONS),
  itemId: z.string().min(1),
});

export const summarizeOutput = z.object({
  summary: z.string().max(500),
});

export const suggestTagsOutput = z.object({
  tags: z.array(z.string().min(1)).min(1).max(5),
});

export const suggestLinksOutput = z.object({
  links: z
    .array(z.object({ targetId: z.string().min(1), reason: z.string() }))
    .max(5),
});

export const suggestSpaceOutput = z.object({
  spaceId: z.string().nullable(),
  reason: z.string(),
});

export const OUTPUT_SCHEMAS: Record<AiAction, z.ZodTypeAny> = {
  SUMMARIZE: summarizeOutput,
  SUGGEST_TAGS: suggestTagsOutput,
  SUGGEST_LINKS: suggestLinksOutput,
  SUGGEST_SPACE: suggestSpaceOutput,
};

type ValidationResult =
  | { ok: true; data: unknown }
  | { ok: false; errors: string };

export function validateAiOutput(
  action: AiAction,
  rawStr: string,
  allowlistIds?: Set<string>,
): ValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawStr);
  } catch {
    return { ok: false, errors: 'Output không phải JSON hợp lệ' };
  }

  const schema = OUTPUT_SCHEMAS[action];
  const result = schema.safeParse(parsed);
  if (!result.success) {
    return { ok: false, errors: result.error.message };
  }

  // Allowlist ID check
  if (allowlistIds) {
    if (action === 'SUGGEST_LINKS') {
      const data = result.data as { links: { targetId: string; reason: string }[] };
      const badId = data.links.find((l) => !allowlistIds.has(l.targetId));
      if (badId) {
        return { ok: false, errors: `targetId '${badId.targetId}' không có trong allowlist` };
      }
    }
    if (action === 'SUGGEST_SPACE') {
      const data = result.data as { spaceId: string | null; reason: string };
      if (data.spaceId !== null && !allowlistIds.has(data.spaceId)) {
        return { ok: false, errors: `spaceId '${data.spaceId}' không có trong allowlist` };
      }
    }
  }

  return { ok: true, data: result.data };
}
