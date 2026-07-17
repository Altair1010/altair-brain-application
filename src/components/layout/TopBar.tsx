'use client';

import { PanelLeft, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LogoutButton } from '@/components/auth/LogoutButton';
import { useUiStore } from '@/store/ui';

// Thanh trên: toggle sidebar + Ghi nhanh (dummy, mở captureOpen — modal ở M3) + Đăng xuất.
export function TopBar() {
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const setCaptureOpen = useUiStore((s) => s.setCaptureOpen);

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-border bg-surface px-4">
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={toggleSidebar}
        aria-label="Ẩn/hiện thanh bên"
      >
        <PanelLeft className="size-4" aria-hidden />
      </Button>
      <div className="flex-1" />
      <Button variant="outline" size="sm" onClick={() => setCaptureOpen(true)}>
        <Plus className="size-4" aria-hidden />
        Ghi nhanh
      </Button>
      <LogoutButton />
    </header>
  );
}
