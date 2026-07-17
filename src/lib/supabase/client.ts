import { createBrowserClient } from '@supabase/ssr';

// Browser client — RLS là gác cổng, không tin client. Chỉ dùng anon key public.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
