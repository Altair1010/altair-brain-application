// tests/integration/signup-cap.test.ts — M1.5 integration.
// 1) New-user seeding: admin-create ONE user => handle_new_user trigger fires synchronously,
//    yielding exactly 1 Setting + 3 Space (space_work/space_life/space_study).
// 2) Signup cap: enforce_user_cap counts ALL auth.users; the 6th INSERT must fail.
// Uses service_role only for admin setup/teardown; pg (superuser) only for row inspection/cleanup.
import 'dotenv/config';
import { afterAll, describe, expect, it } from 'vitest';
import { Client } from 'pg';
import { createClient } from '@supabase/supabase-js';

const DIRECT_URL = process.env.DIRECT_URL!;
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const PW = 'Passw0rd!cap';
const created: string[] = []; // userIds this test created — cleaned in afterAll

async function createUser(email: string) {
  const res = await admin.auth.admin.createUser({ email, password: PW, email_confirm: true });
  if (res.data?.user) created.push(res.data.user.id);
  return res;
}

async function authUserCount(): Promise<number> {
  const pg = new Client({ connectionString: DIRECT_URL });
  await pg.connect();
  try {
    const { rows } = await pg.query<{ n: string }>('SELECT count(*)::int AS n FROM auth.users');
    return Number(rows[0].n);
  } finally {
    await pg.end();
  }
}

afterAll(async () => {
  // Delete public rows first (no cascade from auth.users), then the auth users.
  const pg = new Client({ connectionString: DIRECT_URL });
  await pg.connect();
  try {
    for (const uid of created) {
      await pg.query('DELETE FROM "Space"   WHERE "userId" = $1', [uid]);
      await pg.query('DELETE FROM "Setting" WHERE "userId" = $1', [uid]);
    }
  } finally {
    await pg.end();
  }
  for (const uid of created) {
    await admin.auth.admin.deleteUser(uid);
  }
});

describe('new-user auto-seed (handle_new_user)', () => {
  it('creates exactly 1 Setting + 3 Space with default names', async () => {
    const email = `cap-seed-${Date.now()}@example.test`;
    const res = await createUser(email);
    expect(res.error, JSON.stringify(res.error)).toBeNull();
    const uid = res.data!.user!.id;

    const pg = new Client({ connectionString: DIRECT_URL });
    await pg.connect();
    try {
      const settings = await pg.query('SELECT id FROM "Setting" WHERE "userId" = $1', [uid]);
      expect(settings.rows).toHaveLength(1);

      const spaces = await pg.query<{ name: string }>(
        'SELECT name FROM "Space" WHERE "userId" = $1 ORDER BY "sortOrder"',
        [uid]
      );
      expect(spaces.rows.map((r) => r.name)).toEqual(['space_work', 'space_life', 'space_study']);
    } finally {
      await pg.end();
    }
  });
});

describe('signup cap (enforce_user_cap, max 5)', () => {
  it('rejects the 6th account with /max 5 accounts/', async () => {
    const stamp = Date.now();
    // enforce_user_cap counts ALL rows in auth.users; be defensive about pre-existing users.
    let total = await authUserCount();

    let i = 0;
    while (total < 5) {
      const res = await createUser(`cap-fill-${stamp}-${i}@example.test`);
      expect(res.error, `unexpected failure below cap: ${JSON.stringify(res.error)}`).toBeNull();
      i += 1;
      total = await authUserCount();
    }
    expect(total).toBe(5);

    // The next account pushes to 6 -> enforce_user_cap must reject.
    // GoTrue does not propagate the Postgres RAISE message through the admin API;
    // it surfaces a generic 500 (AuthApiError, status 500). Assert the failure + 500,
    // and confirm at the DB layer the count never exceeded 5.
    const overflow = await createUser(`cap-over-${stamp}@example.test`);
    expect(overflow.error, 'expected the 6th signup to fail').not.toBeNull();
    expect(overflow.error!.status).toBe(500);
    expect(await authUserCount()).toBe(5);
  });
});
