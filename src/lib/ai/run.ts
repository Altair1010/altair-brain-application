import Anthropic from '@anthropic-ai/sdk';
import { AI_TEMPERATURE } from '@/lib/constants';
import { sanitizeExternal } from '@/lib/ai/sanitize';
import { GLOBAL_CONTRACT, SCHEMA_OF, MAX_TOKENS_OF, buildUser, buildRepairPrompt } from '@/lib/ai/prompts';
import type { AiAction } from '@/lib/ai/prompts';
import { aiActionInput, validateAiOutput } from '@/lib/validators/ai';
import { getDailyRunCount, savePromptRun, createAiSuggestion } from '@/lib/repo/ai';
import { getFullSetting } from '@/lib/repo/setting';
import { getItemForAi, listCandidateItems } from '@/lib/repo/item';
import { listSpaces } from '@/lib/repo/space';
import { normalizeTag } from '@/lib/normalize';

// ---------------------------------------------------------------------------
// HTTP error helper
// ---------------------------------------------------------------------------

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

async function callAnthropicApi(args: {
  model: string;
  temperature: number;
  max_tokens: number;
  system: string;
  user: string;
}): Promise<{ content: string; inputTokens: number; outputTokens: number }> {
  const client = new Anthropic();
  const response = await client.messages.create({
    model: args.model,
    max_tokens: args.max_tokens,
    temperature: args.temperature,
    system: args.system,
    messages: [{ role: 'user', content: args.user }],
  });
  const content = response.content[0]?.type === 'text' ? response.content[0].text : '';
  return {
    content,
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
  };
}

type LoadedContext = {
  text: string;
  candidates: { id: string; title?: string; name?: string; content?: string }[];
  allowlist: Set<string>;
  existingTags: string[];
};

async function loadContext(
  userId: string,
  action: AiAction,
  itemId: string,
): Promise<LoadedContext> {
  const item = await getItemForAi(userId, itemId);
  if (!item) throw new HttpError(404, `Item không tồn tại: ${itemId}`);

  if (action === 'SUMMARIZE') {
    return {
      text: item.content.slice(0, 8000),
      candidates: [],
      allowlist: new Set(),
      existingTags: [],
    };
  }

  if (action === 'SUGGEST_TAGS') {
    return {
      text: item.content.slice(0, 4000),
      candidates: [],
      allowlist: new Set(),
      existingTags: item.tags.map((t) => t.name),
    };
  }

  if (action === 'SUGGEST_LINKS') {
    const candidates = await listCandidateItems(userId, itemId);
    return {
      text: item.content.slice(0, 4000),
      candidates: candidates.map((c) => ({
        id: c.id,
        title: c.title,
        content: c.content.slice(0, 300),
      })),
      allowlist: new Set(candidates.map((c) => c.id)),
      existingTags: [],
    };
  }

  // SUGGEST_SPACE
  const spaces = await listSpaces(userId);
  return {
    text: item.content.slice(0, 4000),
    candidates: spaces.map((s) => ({ id: s.id, name: s.name })),
    allowlist: new Set(spaces.map((s) => s.id)),
    existingTags: [],
  };
}

function normalizePayload(action: AiAction, data: unknown): unknown {
  if (action !== 'SUGGEST_TAGS') return data;
  const d = data as { tags: string[] };
  return { tags: d.tags.map((t) => normalizeTag(t)).filter((t) => t.length > 0) };
}

// ---------------------------------------------------------------------------
// Main pipeline — 9 steps
// ---------------------------------------------------------------------------

export async function runAi(
  userId: string,
  action: AiAction,
  itemId: string,
): Promise<{ suggestionId: string }> {
  // Step 1 — validate input
  aiActionInput.parse({ action, itemId });

  // Step 2 — assertAiEnabled
  const setting = await getFullSetting(userId);
  if (setting.aiMode === 'OFF') throw new HttpError(403, 'AI tắt');
  if (setting.aiMode === 'PROACTIVE') throw new HttpError(501, 'Chế độ PROACTIVE chưa được hỗ trợ');
  if (!setting.hasApiKey) throw new HttpError(400, 'Chưa cấu hình API key');
  if (!setting.aiModel) throw new HttpError(400, 'Chưa chọn AI model');
  const dailyCount = await getDailyRunCount(userId);
  if (dailyCount >= setting.aiDailyCap) throw new HttpError(429, `Đã vượt giới hạn ${setting.aiDailyCap} lần/ngày`);

  // Step 3 — load context
  const ctx = await loadContext(userId, action, itemId);

  // Step 4 — sanitize
  const safeContent = sanitizeExternal(ctx.text);

  // Step 5 — build prompt + call LLM
  const systemPrompt = GLOBAL_CONTRACT + SCHEMA_OF[action];
  const userPrompt = buildUser(action, safeContent, ctx.candidates, ctx.existingTags);
  const max_tokens = MAX_TOKENS_OF[action];

  const t0 = Date.now();
  let rawOutput: string;
  let inputTokens: number;
  let outputTokens: number;

  try {
    const res = await callAnthropicApi({
      model: setting.aiModel,
      temperature: AI_TEMPERATURE,
      max_tokens,
      system: systemPrompt,
      user: userPrompt,
    });
    rawOutput = res.content;
    inputTokens = res.inputTokens;
    outputTokens = res.outputTokens;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await savePromptRun(userId, {
      action,
      model: setting.aiModel,
      temperature: AI_TEMPERATURE,
      systemPrompt,
      userPrompt,
      rawOutput: undefined,
      outputValid: false,
      repaired: false,
      errorMessage: msg,
      inputTokens: 0,
      outputTokens: 0,
      latencyMs: Date.now() - t0,
    });
    throw new HttpError(502, `Lỗi gọi AI: ${msg}`);
  }

  // Step 6 — validate output
  let validated = validateAiOutput(action, rawOutput, ctx.allowlist.size > 0 ? ctx.allowlist : undefined);

  // Step 7 — repair once if invalid
  let repaired = false;
  let repairInputTokens = 0;
  let repairOutputTokens = 0;

  if (!validated.ok) {
    const repairPrompt = buildRepairPrompt(action, rawOutput, validated.errors);
    try {
      const repairRes = await callAnthropicApi({
        model: setting.aiModel,
        temperature: 0,
        max_tokens,
        system: systemPrompt,
        user: repairPrompt,
      });
      rawOutput = repairRes.content;
      repairInputTokens = repairRes.inputTokens;
      repairOutputTokens = repairRes.outputTokens;
      validated = validateAiOutput(action, rawOutput, ctx.allowlist.size > 0 ? ctx.allowlist : undefined);
      repaired = true;
    } catch {
      // repair call failed — keep validated.ok = false
    }
  }

  // Step 8 — save PromptRun (always, except when step 2 threw 429)
  const run = await savePromptRun(userId, {
    action,
    model: setting.aiModel,
    temperature: AI_TEMPERATURE,
    systemPrompt,
    userPrompt,
    rawOutput,
    outputValid: validated.ok,
    repaired,
    errorMessage: validated.ok ? undefined : validated.errors,
    inputTokens: inputTokens + repairInputTokens,
    outputTokens: outputTokens + repairOutputTokens,
    latencyMs: Date.now() - t0,
  });

  // Step 9 — create suggestion or throw 422
  if (!validated.ok) {
    throw new HttpError(422, 'AI trả về dữ liệu không hợp lệ sau khi repair');
  }

  const payload = normalizePayload(action, validated.data);
  const suggestion = await createAiSuggestion(userId, itemId, action, payload, run.id);
  return { suggestionId: suggestion.id };
}
