// src/lib/repo/ai.ts — NGUỒN DUY NHẤT gọi prisma.promptRun.* và prisma.aiSuggestion.*
import { prisma } from '@/lib/db';
import type { AiAction } from '@/lib/ai/prompts';
import { addTag } from '@/lib/repo/tag';
import { assignSpace } from '@/lib/repo/space';
import { createVersion } from '@/lib/repo/version';

// ---------------------------------------------------------------------------
// Daily cap
// ---------------------------------------------------------------------------

/** Đếm số PromptRun của userId trong 24h gần nhất. */
export async function getDailyRunCount(userId: string): Promise<number> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return prisma.promptRun.count({
    where: { userId, createdAt: { gte: since } },
  });
}

// ---------------------------------------------------------------------------
// PromptRun
// ---------------------------------------------------------------------------

export type SavePromptRunArgs = {
  action: AiAction;
  model: string;
  temperature: number;
  systemPrompt: string;
  userPrompt: string;
  rawOutput?: string;
  outputValid: boolean;
  repaired: boolean;
  errorMessage?: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
};

export async function savePromptRun(
  userId: string,
  args: SavePromptRunArgs,
): Promise<{ id: string }> {
  const row = await prisma.promptRun.create({
    data: {
      userId,
      action: args.action,
      model: args.model,
      temperature: args.temperature,
      systemPrompt: args.systemPrompt,
      userPrompt: args.userPrompt,
      rawOutput: args.rawOutput,
      outputValid: args.outputValid,
      repaired: args.repaired,
      errorMessage: args.errorMessage,
      inputTokens: args.inputTokens,
      outputTokens: args.outputTokens,
      latencyMs: args.latencyMs,
    },
    select: { id: true },
  });
  return { id: row.id };
}

// ---------------------------------------------------------------------------
// AiSuggestion
// ---------------------------------------------------------------------------

export async function createAiSuggestion(
  userId: string,
  itemId: string,
  action: AiAction,
  payload: unknown,
  runId: string,
): Promise<{ id: string }> {
  const row = await prisma.aiSuggestion.create({
    data: {
      userId,
      itemId,
      action,
      payload: typeof payload === 'string' ? payload : JSON.stringify(payload),
      status: 'PENDING',
      aiRunId: runId,
    },
    select: { id: true },
  });
  return { id: row.id };
}

// ---------------------------------------------------------------------------
// Read suggestions
// ---------------------------------------------------------------------------

export type SuggestionRow = {
  id: string;
  action: string;
  payload: string;
  status: string;
  aiRunId: string;
  createdAt: Date;
  decidedAt: Date | null;
};

export async function getSuggestion(
  id: string,
  userId: string,
): Promise<SuggestionRow | null> {
  return prisma.aiSuggestion.findFirst({
    where: { id, userId },
    select: { id: true, action: true, payload: true, status: true, aiRunId: true, createdAt: true, decidedAt: true },
  });
}

export async function listSuggestionsForItem(
  itemId: string,
  userId: string,
  status?: string,
): Promise<SuggestionRow[]> {
  return prisma.aiSuggestion.findMany({
    where: { itemId, userId, ...(status ? { status } : {}) },
    orderBy: { createdAt: 'desc' },
    select: { id: true, action: true, payload: true, status: true, aiRunId: true, createdAt: true, decidedAt: true },
  });
}

// ---------------------------------------------------------------------------
// Apply / Reject
// ---------------------------------------------------------------------------

/**
 * Áp dụng AiSuggestion đã PENDING:
 * - SUMMARIZE: chỉ hiển thị → không ghi content, tạo version snapshot.
 * - SUGGEST_TAGS: addTag cho từng tag (normalizeTag bên trong addTag).
 * - SUGGEST_SPACE: assignSpace nếu spaceId != null.
 * - SUGGEST_LINKS: tạo ItemLink{source:'AI_SUGGESTED', status:'ACCEPTED'}.
 * Luôn tạo ItemVersion{authorKind:'AI_APPLIED', aiRunId} + cập nhật suggestion ACCEPTED.
 */
export async function applySuggestion(id: string, userId: string): Promise<void> {
  const suggestion = await prisma.aiSuggestion.findFirst({
    where: { id, userId, status: 'PENDING' },
    select: { id: true, itemId: true, action: true, payload: true, aiRunId: true },
  });
  if (!suggestion) throw new Error(`AiSuggestion not found or not PENDING: ${id}`);

  const item = await prisma.item.findFirst({
    where: { id: suggestion.itemId, userId, deletedAt: null },
    select: { id: true, title: true, content: true, type: true },
  });
  if (!item) throw new Error(`Item not found: ${suggestion.itemId}`);

  const action = suggestion.action as AiAction;
  const payload = JSON.parse(suggestion.payload) as unknown;

  // Apply the action-specific writes outside the main transaction (repo fns have their own tx)
  if (action === 'SUGGEST_TAGS') {
    const p = payload as { tags: string[] };
    for (const name of p.tags) {
      await addTag({ userId, itemId: item.id, name });
    }
  } else if (action === 'SUGGEST_SPACE') {
    const p = payload as { spaceId: string | null; reason: string };
    if (p.spaceId) {
      await assignSpace({ userId, itemId: item.id, spaceId: p.spaceId });
    }
  } else if (action === 'SUGGEST_LINKS') {
    const p = payload as { links: { targetId: string; reason: string }[] };
    for (const link of p.links) {
      await prisma.itemLink.upsert({
        where: { sourceId_targetId: { sourceId: item.id, targetId: link.targetId } },
        create: {
          userId,
          sourceId: item.id,
          targetId: link.targetId,
          source: 'AI_SUGGESTED',
          status: 'ACCEPTED',
        },
        update: { status: 'ACCEPTED' },
      });
    }
  }
  // SUMMARIZE: payload shows in panel only — no item write needed.

  // Create ItemVersion snapshot + mark suggestion ACCEPTED in one transaction.
  await prisma.$transaction(async (tx) => {
    await createVersion(tx, {
      itemId: item.id,
      userId,
      title: item.title,
      content: item.content,
      type: item.type,
      reason: `Áp dụng đề xuất AI: ${action}`,
      authorKind: 'AI_APPLIED',
      aiRunId: suggestion.aiRunId,
    });
    await tx.aiSuggestion.update({
      where: { id },
      data: { status: 'ACCEPTED', decidedAt: new Date() },
    });
  });
}

export async function rejectSuggestion(id: string, userId: string): Promise<void> {
  const suggestion = await prisma.aiSuggestion.findFirst({
    where: { id, userId, status: 'PENDING' },
    select: { id: true },
  });
  if (!suggestion) throw new Error(`AiSuggestion not found or not PENDING: ${id}`);

  await prisma.aiSuggestion.update({
    where: { id },
    data: { status: 'REJECTED', decidedAt: new Date() },
  });
}

// ---------------------------------------------------------------------------
// M12 Backup — dump helpers (FULL dump)
// ---------------------------------------------------------------------------

/** Dump TẤT CẢ AiSuggestion của user cho export. */
export function dumpAiSuggestions(userId: string) {
  return prisma.aiSuggestion.findMany({ where: { userId }, orderBy: { id: 'asc' } });
}

/** Dump TẤT CẢ PromptRun của user cho export. */
export function dumpPromptRuns(userId: string) {
  return prisma.promptRun.findMany({ where: { userId }, orderBy: { id: 'asc' } });
}
