'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  Inbox,
  Library,
  CheckSquare,
  Calendar,
  Layers,
  Search,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { NAV_TABS } from '@/lib/constants';
import { useUiStore } from '@/store/ui';

// Nav lấy TỪ NAV_TABS (KHÓA 8 tab) — không tạo danh sách tab thứ 2.
type NavTab = (typeof NAV_TABS)[number];

const META: Record<NavTab, { label: string; icon: LucideIcon; href: string }> = {
  home: { label: 'Trang chủ', icon: Home, href: '/' },
  inbox: { label: 'Hộp thư', icon: Inbox, href: '/inbox' },
  library: { label: 'Thư viện', icon: Library, href: '/library' },
  tasks: { label: 'Công việc', icon: CheckSquare, href: '/tasks' },
  calendar: { label: 'Lịch', icon: Calendar, href: '/calendar' },
  spaces: { label: 'Không gian', icon: Layers, href: '/spaces' },
  search: { label: 'Tìm kiếm', icon: Search, href: '/search' },
  settings: { label: 'Cài đặt', icon: Settings, href: '/settings' },
};

export function Sidebar() {
  const pathname = usePathname();
  const sidebarOpen = useUiStore((s) => s.sidebarOpen);
  const focusMode = useUiStore((s) => s.focusMode);

  if (!sidebarOpen || focusMode) return null;

  return (
    <nav
      aria-label="Điều hướng chính"
      className="flex w-60 shrink-0 flex-col gap-1 border-r border-border bg-surface p-3"
    >
      <div className="px-2 py-3 font-heading text-lg font-semibold">Altair</div>
      {NAV_TABS.map((tab) => {
        const { label, icon: Icon, href } = META[tab];
        const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
        return (
          <Link
            key={tab}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
              active
                ? 'bg-accent/15 text-accent'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
