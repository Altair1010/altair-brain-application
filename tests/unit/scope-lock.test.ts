import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ITEM_TYPES, NAV_TABS } from '../../src/lib/constants';

const __dirname = dirname(fileURLToPath(import.meta.url));
const schemaPath = resolve(__dirname, '../../prisma/schema.prisma');

describe('scope lock', () => {
  it('has exactly 8 nav tabs', () => {
    expect(NAV_TABS.length).toBe(8);
  });

  it('has exactly 4 item types', () => {
    expect(ITEM_TYPES.length).toBe(4);
  });

  it('has exactly 11 Prisma models', () => {
    const schema = readFileSync(schemaPath, 'utf8');
    const models = schema.match(/^model \w+/gm) ?? [];
    expect(models.length).toBe(11);
  });
});
