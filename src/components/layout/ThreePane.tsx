'use client';

import { useUiStore } from '@/store/ui';

// 3-pane §F: list 320 (giữa) + detail flex-1. Cột nav 240 do Sidebar lo riêng.
// < 1024px: xếp chồng list → detail. Focus mode (Ctrl+\) ẩn luôn cột list.
type ThreePaneProps = {
  list: React.ReactNode;
  children: React.ReactNode;
};

export function ThreePane({ list, children }: ThreePaneProps) {
  const focusMode = useUiStore((s) => s.focusMode);

  return (
    <div className="flex flex-1 flex-col overflow-hidden lg:flex-row">
      {!focusMode && (
        <div className="flex w-full shrink-0 flex-col overflow-y-auto border-b border-border lg:w-80 lg:border-b-0 lg:border-r">
          {list}
        </div>
      )}
      <div className="flex flex-1 flex-col overflow-y-auto">{children}</div>
    </div>
  );
}
