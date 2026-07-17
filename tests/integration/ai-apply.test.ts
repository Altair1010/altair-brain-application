// tests/integration/ai-apply.test.ts — M11b: applySuggestion / rejectSuggestion
// Real Prisma (DIRECT_URL bypasses RLS). No Anthropic calls needed (testing repo layer).
import 'dotenv/config';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { applySuggestion, rejectSuggestion, createAiSuggestion } from '../../src/lib/repo/ai';
import { createItem } from '../../src/lib/repo/item';

vi.mock('@anthropic-ai/sdk', () => ({
  default: class { messages = { create: vi.fn() }; },
}));

const TEST_USER_ID = '00000000-0000-0000-0000-000000000097';

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  }),
});

async function seedSetting() {
  await prisma.setting.upsert({
    where: { userId: TEST_USER_ID },
    create: { userId: TEST_USER_ID, aiMode: 'ON_DEMAND', aiModel: 'claude-haiku-4-5-20251001', hasApiKey: true, aiDailyCap: 100 },
    update: { aiMode: 'ON_DEMAND', aiModel: 'claude-haiku-4-5-20251001', hasApiKey: true, aiDailyCap: 100 },
  });
}

async function seedRun(): Promise<string> {
  const row = await prisma.promptRun.create({
    data: {
      userId: TEST_USER_ID,
      action: 'SUMMARIZE',
      model: 'test-model',
      temperature: 0.1,
      systemPrompt: 's',
      userPrompt: 'u',
      outputValid: true,
      repaired: false,
      inputTokens: 1,
      outputTokens: 1,
      latencyMs: 100,
    },
    select: { id: true },
  });
  return row.id;
}

afterAll(async () => {
  await prisma.aiSuggestion.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.itemVersion.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.itemLink.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.itemTag.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.itemSpace.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.space.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.promptRun.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.item.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.setting.deleteMany({ where: { userId: TEST_USER_ID } });
  await prisma.$disconnect();
});

afterEach(() => vi.clearAllMocks());

describe('applySuggestion / rejectSuggestion — M11b', () => {
  beforeEach(async () => { await seedSetting(); });

  it('A1: SUGGEST_TAGS → ItemTag thêm (normalized), ItemVersion AI_APPLIED, content bất biến', async () => {
    const { id: itemId } = await createItem({ userId: TEST_USER_ID, text: 'Test item for tags' });
    const item0 = await prisma.item.findFirst({ where: { id: itemId }, select: { content: true } });
    const runId = await seedRun();
    const { id: suggId } = await createAiSuggestion(
      TEST_USER_ID, itemId, 'SUGGEST_TAGS',
      { tags: ['  RAG!! ', 'vector database'] },
      runId,
    );

    await applySuggestion(suggId, TEST_USER_ID);

    const tags = await prisma.itemTag.findMany({ where: { itemId, userId: TEST_USER_ID }, include: { tag: true } });
    const names = tags.map((t) => t.tag.name);
    expect(names).toContain('rag!!');
    expect(names).toContain('vector database');
    expect(names).not.toContain('  RAG!! ');

    const versions = await prisma.itemVersion.findMany({ where: { itemId, userId: TEST_USER_ID } });
    expect(versions.length).toBe(1);
    expect(versions[0].authorKind).toBe('AI_APPLIED');
    expect(versions[0].aiRunId).toBe(runId);

    const item1 = await prisma.item.findFirst({ where: { id: itemId }, select: { content: true } });
    expect(item1?.content).toBe(item0?.content);

    const sugg = await prisma.aiSuggestion.findFirst({ where: { id: suggId } });
    expect(sugg?.status).toBe('ACCEPTED');
    expect(sugg?.decidedAt).not.toBeNull();
  });

  it('A2: SUGGEST_SPACE (spaceId=null) → ItemSpace không tạo, ItemVersion AI_APPLIED', async () => {
    const { id: itemId } = await createItem({ userId: TEST_USER_ID, text: 'Space test item' });
    const runId = await seedRun();
    const { id: suggId } = await createAiSuggestion(
      TEST_USER_ID, itemId, 'SUGGEST_SPACE',
      { spaceId: null, reason: 'No suitable space found' },
      runId,
    );

    await applySuggestion(suggId, TEST_USER_ID);

    const itemSpaces = await prisma.itemSpace.findMany({ where: { itemId, userId: TEST_USER_ID } });
    expect(itemSpaces.length).toBe(0);

    const versions = await prisma.itemVersion.findMany({ where: { itemId, userId: TEST_USER_ID } });
    expect(versions.length).toBe(1);
    expect(versions[0].authorKind).toBe('AI_APPLIED');
  });

  it('A3: SUGGEST_SPACE (spaceId valid) → ItemSpace gán, ItemVersion AI_APPLIED', async () => {
    const space = await prisma.space.create({
      data: { userId: TEST_USER_ID, name: 'ApplyTest' },
    });
    const { id: itemId } = await createItem({ userId: TEST_USER_ID, text: 'Space assign item' });
    const runId = await seedRun();
    const { id: suggId } = await createAiSuggestion(
      TEST_USER_ID, itemId, 'SUGGEST_SPACE',
      { spaceId: space.id, reason: 'Fits work context' },
      runId,
    );

    await applySuggestion(suggId, TEST_USER_ID);

    const itemSpaces = await prisma.itemSpace.findMany({ where: { itemId, userId: TEST_USER_ID } });
    expect(itemSpaces.some((s) => s.spaceId === space.id)).toBe(true);

    const versions = await prisma.itemVersion.findMany({ where: { itemId, userId: TEST_USER_ID } });
    expect(versions.length).toBe(1);
    expect(versions[0].authorKind).toBe('AI_APPLIED');
  });

  it('A4: SUMMARIZE → item.content bất biến, ItemVersion AI_APPLIED', async () => {
    const { id: itemId } = await createItem({ userId: TEST_USER_ID, text: 'Ghi chú gốc không được thay đổi.' });
    const item0 = await prisma.item.findFirst({ where: { id: itemId }, select: { content: true } });
    const runId = await seedRun();
    const { id: suggId } = await createAiSuggestion(
      TEST_USER_ID, itemId, 'SUMMARIZE',
      { summary: 'AI summary không được ghi vào content.' },
      runId,
    );

    await applySuggestion(suggId, TEST_USER_ID);

    const item1 = await prisma.item.findFirst({ where: { id: itemId }, select: { content: true } });
    expect(item1?.content).toBe(item0?.content);

    const versions = await prisma.itemVersion.findMany({ where: { itemId, userId: TEST_USER_ID } });
    expect(versions.length).toBe(1);
    expect(versions[0].authorKind).toBe('AI_APPLIED');
  });

  it('A5: SUGGEST_LINKS → ItemLink AI_SUGGESTED ACCEPTED, ItemVersion AI_APPLIED', async () => {
    const { id: sourceId } = await createItem({ userId: TEST_USER_ID, text: 'Source item' });
    const { id: targetId } = await createItem({ userId: TEST_USER_ID, text: 'Target item' });
    const runId = await seedRun();
    const { id: suggId } = await createAiSuggestion(
      TEST_USER_ID, sourceId, 'SUGGEST_LINKS',
      { links: [{ targetId, reason: 'Related topics' }] },
      runId,
    );

    await applySuggestion(suggId, TEST_USER_ID);

    const link = await prisma.itemLink.findFirst({ where: { sourceId, targetId } });
    expect(link?.source).toBe('AI_SUGGESTED');
    expect(link?.status).toBe('ACCEPTED');

    const versions = await prisma.itemVersion.findMany({ where: { itemId: sourceId, userId: TEST_USER_ID } });
    expect(versions.length).toBe(1);
    expect(versions[0].authorKind).toBe('AI_APPLIED');
  });

  it('A6: rejectSuggestion → status REJECTED, decidedAt set, 0 ItemVersion', async () => {
    const { id: itemId } = await createItem({ userId: TEST_USER_ID, text: 'Item to reject' });
    const runId = await seedRun();
    const { id: suggId } = await createAiSuggestion(
      TEST_USER_ID, itemId, 'SUMMARIZE',
      { summary: 'To be rejected.' },
      runId,
    );

    await rejectSuggestion(suggId, TEST_USER_ID);

    const sugg = await prisma.aiSuggestion.findFirst({ where: { id: suggId } });
    expect(sugg?.status).toBe('REJECTED');
    expect(sugg?.decidedAt).not.toBeNull();

    const versions = await prisma.itemVersion.findMany({ where: { itemId, userId: TEST_USER_ID } });
    expect(versions.length).toBe(0);
  });

  it('A7: apply ACCEPTED → throws (not PENDING)', async () => {
    const { id: itemId } = await createItem({ userId: TEST_USER_ID, text: 'Double apply item' });
    const runId = await seedRun();
    const { id: suggId } = await createAiSuggestion(
      TEST_USER_ID, itemId, 'SUMMARIZE',
      { summary: 'Applied once.' },
      runId,
    );

    await applySuggestion(suggId, TEST_USER_ID);
    await expect(applySuggestion(suggId, TEST_USER_ID)).rejects.toThrow('not PENDING');
  });
});
