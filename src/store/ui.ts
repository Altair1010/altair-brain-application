import { create } from 'zustand';
import type { ITEM_TYPES, ITEM_STATUSES } from '@/lib/constants';

// UI-only state (Zustand). Server rows sống ở TanStack Query — cấm copy vào đây.
type ItemType = (typeof ITEM_TYPES)[number];
type ItemStatus = (typeof ITEM_STATUSES)[number];

// Filter thư viện. type/status là enum literal từ constants; space/tag là id do user cấu hình.
export type LibraryFilters = {
  type?: ItemType;
  space?: string;
  tag?: string;
  status?: ItemStatus;
};

type UiState = {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  focusMode: boolean; // F4 Ctrl+\: ẩn sidebar + list để tập trung viết
  toggleFocusMode: () => void;
  captureOpen: boolean;
  setCaptureOpen: (open: boolean) => void;
  filters: LibraryFilters;
  setFilters: (filters: LibraryFilters) => void;
};

export const useUiStore = create<UiState>((set) => ({
  sidebarOpen: true,
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  focusMode: false,
  toggleFocusMode: () => set((s) => ({ focusMode: !s.focusMode })),
  captureOpen: false,
  setCaptureOpen: (open) => set({ captureOpen: open }),
  filters: {},
  setFilters: (filters) => set({ filters }),
}));
