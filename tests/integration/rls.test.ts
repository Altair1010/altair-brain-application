// tests/integration/rls.test.ts — M1.5 integration.
// 1) RLS-coverage scan: every public table with a userId column has RLS on (pg superuser).
// 2) Cross-user isolation (S9): tested through supabase-js USER sessions, NOT Prisma
//    (Prisma connects as postgres superuser and BYPASSES RLS).
import 'dotenv/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client } from 'pg';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const DIRECT_URL = process.env.DIRECT_URL!;
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// Fresh anon-key client so each user gets its own session (RLS-relevant).
function anonClient(): SupabaseClient {
  return createClient(SUPABASE_URL, ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

describe('RLS coverage scan (public tables with userId)', () => {
  it('every public table having a userId column has RLS enabled (expect 11)', async () => {
    const pg = new Client({ connectionString: DIRECT_URL });
    await pg.connect();
    try {
      const { rows } = await pg.query<{ relname: string; relrowsecurity: boolean }>(
        `SELECT c.relname, c.relrowsecurity
           FROM information_schema.columns col
           JOIN pg_class c ON c.relname = col.table_name
           JOIN pg_namespace n ON n.oid = c.relnamespace
          WHERE col.table_schema = 'public'
            AND col.column_name = 'userId'
            AND n.nspname = 'public'
            AND c.relkind = 'r'
          ORDER BY c.relname;`
      );

      const withoutRls = rows.filter((r) => !r.relrowsecurity).map((r) => r.relname);
      expect(withoutRls, `tables lacking RLS: ${withoutRls.join(', ')}`).toEqual([]);
      expect(rows.length).toBe(11);
    } finally {
      await pg.end();
    }
  });
});

describe('cross-user isolation (S9)', () => {
  const PW = 'Passw0rd!test';
  const stamp = Date.now();
  const emailA = `rls-a-${stamp}@example.test`;
  const emailB = `rls-b-${stamp}@example.test`;
  let userAId = '';
  let userBId = '';
  let itemId = '';

  beforeAll(async () => {
    const a = await admin.auth.admin.createUser({
      email: emailA,
      password: PW,
      email_confirm: true,
    });
    if (a.error) throw a.error;
    userAId = a.data.user!.id;

    const b = await admin.auth.admin.createUser({
      email: emailB,
      password: PW,
      email_confirm: true,
    });
    if (b.error) throw b.error;
    userBId = b.data.user!.id;
  });

  afterAll(async () => {
    // No FK auth.users -> public.*, so no cascade: clean public rows ourselves.
    const pg = new Client({ connectionString: DIRECT_URL });
    await pg.connect();
    try {
      for (const uid of [userAId, userBId].filter(Boolean)) {
        await pg.query('DELETE FROM "Item"    WHERE "userId" = $1', [uid]);
        await pg.query('DELETE FROM "Space"   WHERE "userId" = $1', [uid]);
        await pg.query('DELETE FROM "Setting" WHERE "userId" = $1', [uid]);
      }
    } finally {
      await pg.end();
    }
    if (userAId) await admin.auth.admin.deleteUser(userAId);
    if (userBId) await admin.auth.admin.deleteUser(userBId);
  });

  it('userB cannot see userA rows; userA sees own row', async () => {
    // userA signs in and inserts one Item via its own RLS session.
    const clientA = anonClient();
    const signInA = await clientA.auth.signInWithPassword({ email: emailA, password: PW });
    if (signInA.error) throw signInA.error;

    itemId = crypto.randomUUID();
    const ins = await clientA
      .from('Item')
      .insert({
        id: itemId,
        userId: userAId,
        title: 'secret of A',
        updatedAt: new Date().toISOString(), // no DB default -> must supply
      })
      .select();
    expect(ins.error, JSON.stringify(ins.error)).toBeNull();
    expect(ins.data).toHaveLength(1);

    // Sanity: userA sees their own row.
    const selfA = await clientA.from('Item').select('id').eq('id', itemId);
    expect(selfA.error).toBeNull();
    expect(selfA.data).toHaveLength(1);

    // userB signs in with a fresh session and must see 0 rows.
    const clientB = anonClient();
    const signInB = await clientB.auth.signInWithPassword({ email: emailB, password: PW });
    if (signInB.error) throw signInB.error;

    const selB = await clientB.from('Item').select('id');
    expect(selB.error).toBeNull();
    expect(selB.data).toEqual([]);
  });
});
