import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

// Server client — dùng trong Server Components / Server Actions / Route Handlers.
// Đọc/ghi session qua cookie store của Next. RLS vẫn là gác cổng.
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // setAll gọi từ Server Component — bỏ qua; middleware sẽ làm mới session.
          }
        },
      },
    },
  );
}
