'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
import { QuickCapture } from '@/components/capture/QuickCapture';
import { useUiStore } from '@/store/ui';

// Shell của 8 tab authed: Sidebar + TopBar + nội dung. Ctrl+\ bật focus mode (ẩn sidebar + list); Ctrl+K mở Quick Capture.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const toggleFocusMode = useUiStore((s) => s.toggleFocusMode);
  const setCaptureOpen = useUiStore((s) => s.setCaptureOpen);
  const router = useRouter();

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey && e.key === '\\') {
        e.preventDefault();
        toggleFocusMode();
      }
      // Ctrl+K mở Quick Capture. Chỉ set true (không toggle) → bấm lần nữa không mở chồng.
      if (e.ctrlKey && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setCaptureOpen(true);
      }
      // Ctrl+Shift+F → mở /search
      if (e.ctrlKey && e.shiftKey && (e.key === 'f' || e.key === 'F')) {
        e.preventDefault();
        router.push('/search');
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleFocusMode, setCaptureOpen, router]);

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <TopBar />
        <main className="flex flex-1 flex-col overflow-hidden">{children}</main>
      </div>
      <QuickCapture />
    </div>
  );
}
