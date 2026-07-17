'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { INBOX_KEY } from '@/lib/hooks/useInbox';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useUiStore } from '@/store/ui';
import { createItemAction } from '@/lib/actions/item';
import { ITEM_TYPES } from '@/lib/constants';

type ItemType = (typeof ITEM_TYPES)[number];

const TYPE_LABELS: Record<ItemType, string> = {
  NOTE: 'Ghi chú',
  TASK: 'Công việc',
  EVENT: 'Sự kiện',
  LINK: 'Liên kết',
};

function looksLikeUrl(text: string): boolean {
  return /^https?:\/\//i.test(text.trim());
}

// Quick Capture (F1): ghi một câu ≤3s. Ctrl+K mở (toàn cục). Enter lưu, Shift+Enter xuống dòng,
// Esc đóng (hỏi nếu có text). Type mặc định NOTE; text bắt đầu bằng http(s) → tự gợi ý LINK.
// KHÔNG gọi AI. State điều khiển bởi Zustand captureOpen.
export function QuickCapture() {
  const router = useRouter();
  const qc = useQueryClient();
  const open = useUiStore((s) => s.captureOpen);
  const setOpen = useUiStore((s) => s.setCaptureOpen);

  const [text, setText] = useState('');
  const [type, setType] = useState<ItemType>('NOTE');
  const [manualType, setManualType] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const mutation = useMutation({
    mutationFn: (vars: { text: string; type: ItemType }) =>
      createItemAction({ text: vars.text, type: vars.type }),
    onSuccess: () => {
      // Item mới vào INBOX → làm mới list ngay (F3: hiện < 1s).
      qc.invalidateQueries({ queryKey: INBOX_KEY });
      toast('Đã lưu', {
        action: { label: 'Mở', onClick: () => router.push('/inbox') },
      });
      reset();
      setOpen(false);
    },
    onError: () => {
      toast('Không lưu được. Thử lại.');
    },
  });

  function reset() {
    setText('');
    setType('NOTE');
    setManualType(false);
  }

  // Reset khi mở lại; focus textarea.
  useEffect(() => {
    if (open) {
      reset();
      requestAnimationFrame(() => textareaRef.current?.focus());
    }
  }, [open]);

  const trimmed = text.trim();
  const canSave = trimmed.length > 0 && !mutation.isPending;

  function onTextChange(value: string) {
    setText(value);
    // Tự gợi ý LINK khi text bắt đầu bằng http(s) — vẫn cho user đổi thủ công.
    if (!manualType) setType(looksLikeUrl(value) ? 'LINK' : 'NOTE');
  }

  function pickType(t: ItemType) {
    setManualType(true);
    setType(t);
  }

  function save() {
    if (!canSave) return;
    mutation.mutate({ text: trimmed, type });
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      save();
    }
  }

  function onOpenChange(next: boolean) {
    // Đóng: nếu có text thì hỏi xác nhận (Esc / click ngoài).
    if (!next && trimmed.length > 0) {
      if (!window.confirm('Bỏ nội dung đang ghi?')) return;
    }
    setOpen(next);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>Bạn đang nghĩ gì?</DialogTitle>
        </DialogHeader>

        <Textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Ghi một điều…"
          className="min-h-28 resize-none"
        />

        <div className="flex flex-wrap gap-2">
          {ITEM_TYPES.map((t) => {
            const active = t === type;
            return (
              <Button
                key={t}
                type="button"
                size="sm"
                variant={active ? 'default' : 'outline'}
                aria-pressed={active}
                onClick={() => pickType(t)}
              >
                {TYPE_LABELS[t]}
              </Button>
            );
          })}
        </div>

        <DialogFooter className="items-center justify-between sm:justify-between">
          <span className="text-xs text-muted-foreground">
            Enter để lưu · Shift+Enter xuống dòng · Esc đóng
          </span>
          <Button type="button" onClick={save} disabled={!canSave}>
            {mutation.isPending ? 'Đang lưu…' : 'Lưu'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
