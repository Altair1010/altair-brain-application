import 'server-only';
import { createClient } from '@supabase/supabase-js';

// Service-role client — bypass RLS, CHỈ dùng server-side (backup Storage download,
// Edge Function tương đương). KHÔNG BAO GIỜ import từ code chạy ở client.
export function createServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  );
}
