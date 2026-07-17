import { Card } from '@/components/ui/card';
import { TypeBadge } from './TypeBadge';
import type { ITEM_TYPES } from '@/lib/constants';

// Card item (dummy ở M2 — props thật nối từ repo ở mốc sau). Tái dùng ui/card + TypeBadge.
type ItemCardProps = {
  type: (typeof ITEM_TYPES)[number];
  title: string;
  time?: string;
};

export function ItemCard({ type, title, time }: ItemCardProps) {
  return (
    <Card size="sm" className="gap-2 px-4">
      <div className="flex items-center gap-2">
        <TypeBadge type={type} />
        {time && <span className="text-xs text-muted-foreground">{time}</span>}
      </div>
      <p className="text-sm font-medium">{title}</p>
    </Card>
  );
}
