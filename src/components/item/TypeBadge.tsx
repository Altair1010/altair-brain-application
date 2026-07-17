import { Badge } from '@/components/ui/badge';
import type { ITEM_TYPES } from '@/lib/constants';

// Nhãn loại item. type union lấy từ constants (KHÓA 4 loại). Màu: §F tối đa 2 màu nhấn.
type ItemType = (typeof ITEM_TYPES)[number];

const LABELS: Record<ItemType, string> = {
  NOTE: 'Ghi chú',
  TASK: 'Công việc',
  EVENT: 'Sự kiện',
  LINK: 'Liên kết',
};

const STYLES: Record<ItemType, string> = {
  NOTE: 'bg-muted text-muted-foreground',
  TASK: 'bg-accent/15 text-accent',
  EVENT: 'bg-emerald-500/15 text-emerald-400',
  LINK: 'bg-muted text-muted-foreground',
};

export function TypeBadge({ type }: { type: ItemType }) {
  return <Badge className={STYLES[type]}>{LABELS[type]}</Badge>;
}
