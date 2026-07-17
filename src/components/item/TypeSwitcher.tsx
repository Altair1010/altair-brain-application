'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ITEM_TYPES } from '@/lib/constants';
import { convertTypeAction } from '@/lib/actions/item';

type ItemType = (typeof ITEM_TYPES)[number];

const LABELS: Record<ItemType, string> = {
  NOTE: 'Ghi chú',
  TASK: 'Công việc',
  EVENT: 'Sự kiện',
  LINK: 'Liên kết',
};

// F2 — đổi type giữ nguyên id. EVENT cần startAt → mở dialog nhập giờ trước khi đổi.
export function TypeSwitcher({
  itemId,
  currentType,
  onChanged,
}: {
  itemId: string;
  currentType: ItemType;
  /** Gọi sau khi đổi type thành công — cho phép caller làm mới cache (vd invalidate Inbox). */
  onChanged?: () => void;
}) {
  const router = useRouter();
  const [eventOpen, setEventOpen] = useState(false);
  const [startAt, setStartAt] = useState('');

  async function apply(newType: ItemType, startAtIso?: string) {
    try {
      await convertTypeAction({
        id: itemId,
        fromType: currentType,
        newType,
        startAt: startAtIso ? new Date(startAtIso) : undefined,
      });
      toast('Đã đổi loại');
      onChanged?.();
      router.refresh();
    } catch {
      toast('Không đổi được loại');
    }
  }

  function onPick(t: ItemType) {
    if (t === currentType) return;
    if (t === 'EVENT') {
      setStartAt('');
      setEventOpen(true);
      return;
    }
    void apply(t);
  }

  return (
    <div className="flex flex-wrap gap-2">
      {ITEM_TYPES.map((t) => {
        const active = t === currentType;
        return (
          <Button
            key={t}
            type="button"
            size="sm"
            variant={active ? 'default' : 'outline'}
            aria-pressed={active}
            onClick={() => onPick(t)}
          >
            {LABELS[t]}
          </Button>
        );
      })}

      <Dialog open={eventOpen} onOpenChange={setEventOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Sự kiện bắt đầu lúc</DialogTitle>
          </DialogHeader>
          <Input
            type="datetime-local"
            value={startAt}
            onChange={(e) => setStartAt(e.target.value)}
          />
          <DialogFooter>
            <Button
              type="button"
              disabled={!startAt}
              onClick={async () => {
                await apply('EVENT', startAt);
                setEventOpen(false);
              }}
            >
              Đổi thành sự kiện
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
