// tests/bench/search.bench.ts — M9: FTS p95 < 200ms trên 5000 item.
// Chạy SAU: npm run seed:bench
// Dùng regular Vitest test (không phải bench mode) để đo latency p95.
import 'dotenv/config';
import { describe, it, expect } from 'vitest';
import { searchItems } from '../../src/lib/repo/search';

const TEST_BENCH_USER_ID = '00000000-0000-0000-0000-000000000099';

function percentile(sorted: number[], p: number): number {
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, idx)];
}

async function measureMs(fn: () => Promise<unknown>): Promise<number> {
  const t0 = performance.now();
  await fn();
  return performance.now() - t0;
}

describe('FTS bench — 5000 items (p95 < 200ms)', () => {
  it('websearch "học tập" — p95 < 200ms', async () => {
    const RUNS = 20;
    const times: number[] = [];
    for (let i = 0; i < RUNS; i++) {
      times.push(await measureMs(() =>
        searchItems(TEST_BENCH_USER_ID, {
          query: 'học tập',
          types: [],
          spaceIds: [],
          tagIds: [],
          sort: 'relevance',
        }),
      ));
    }
    times.sort((a, b) => a - b);
    const p95 = percentile(times, 95);
    const p50 = percentile(times, 50);
    console.log(`p50=${p50.toFixed(1)}ms  p95=${p95.toFixed(1)}ms`);
    expect(p95).toBeLessThan(200);
  }, 30_000);

  it('websearch "hoc tap" unaccent — p95 < 200ms', async () => {
    const RUNS = 20;
    const times: number[] = [];
    for (let i = 0; i < RUNS; i++) {
      times.push(await measureMs(() =>
        searchItems(TEST_BENCH_USER_ID, {
          query: 'hoc tap',
          types: [],
          spaceIds: [],
          tagIds: [],
          sort: 'relevance',
        }),
      ));
    }
    times.sort((a, b) => a - b);
    const p95 = percentile(times, 95);
    console.log(`unaccent p95=${p95.toFixed(1)}ms`);
    expect(p95).toBeLessThan(200);
  }, 30_000);

  it('filter type=TASK — p95 < 200ms', async () => {
    const RUNS = 20;
    const times: number[] = [];
    for (let i = 0; i < RUNS; i++) {
      times.push(await measureMs(() =>
        searchItems(TEST_BENCH_USER_ID, {
          query: 'ghi chú',
          types: ['TASK'],
          spaceIds: [],
          tagIds: [],
          sort: 'relevance',
        }),
      ));
    }
    times.sort((a, b) => a - b);
    const p95 = percentile(times, 95);
    console.log(`type filter p95=${p95.toFixed(1)}ms`);
    expect(p95).toBeLessThan(200);
  }, 30_000);
});
