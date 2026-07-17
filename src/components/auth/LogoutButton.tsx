'use client';

import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';

export function LogoutButton() {
  async function onLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    // Hard navigation để xoá session cookie phía server trước khi proxy chạy lại.
    window.location.assign('/login');
  }

  return (
    <Button variant="outline" size="sm" onClick={onLogout}>
      Đăng xuất
    </Button>
  );
}
