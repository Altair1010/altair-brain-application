'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Tag as TagIcon, FolderPlus, Shuffle, Archive, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { TypeBadge } from '@/components/item/TypeBadge';
import { TypeSwitcher } from '@/components/item/TypeSwitcher';
import { APP_TZ } from '@/lib/date';
import { ITEM_TYPES } from '@/lib/constants';
import type { InboxItem } from '@/lib/repo/item';
import {
  INBOX_KEY,
  useSetItemStatus,
  useSoftDelete,
  useRestore,
  useAssignSpace,
  useAddTag,
} from '@/lib/hooks/useInbox';

type ItemType = (typeof ITEM_TYPES)[number];
type Panel = 'space' | 'tag' | 'type' | null;

const fmt = new Intl.DateTimeFormat('vi-VN', {
  timeZone: APP_TZ,
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

export function InboxRow({
  item,
  spaces,
}: {
  item: InboxItem;
  spaces: { id: string; name: string }[];
}) {
  const qc = useQueryClient();
  const setStatus = useSetItemStatus();
  const softDelete = useSoftDelete();
  const restore = useRestore();
  const assignSpace = useAssignSpace();
  const addTag = useAddTag();

  const [panel, setPanel] = useState<Panel>(null);
  const [tagText, setTagText] = useState('');

  function toggle(p: Panel) {
    setPanel((cur) => (cur === p ? null : p));
  }

  function onDelete() {
    softDelete.mutate(
      { id: item.id },
      {
        onSuccess: () =>
          toast('Đã xóa', {
            duration: 10000,
            action: {
              label: 'Hoàn tác',
              onClick: () => restore.mutate({ id: item.id }),
            },
          }),
        onError: () => toast('Không xóa được. Thử lại.'),
      },
    );
  }

  function onAddTag() {
    const name = tagText.trim();
    if (!name) return;
    addTag.mutate(
      { itemId: item.id, name },
      {
        onSuccess: () => {
          setTagText('');
          setPanel(null);
        },
        onError: () => toast('Không thêm được tag.'),
      },
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border p-4">
      <div className="flex items-start gap-2">
        <TypeBadge type={item.type as ItemType} />
        <p className="flex-1 text-sm">{item.title || '(không tiêu đề)'}</p>
        <span className="shrink-0 text-xs text-muted-foreground">
          {fmt.format(item.createdAt)}
        </span>
      </div>

      {(item.spaces.length > 0 || item.tags.length > 0) && (
        <div className="flex flex-wrap gap-1">
          {item.spaces.map((s) => (
            <Badge key={s.spaceId} variant="outline">
              {s.name}
            </Badge>
          ))}
          {item.tags.map((t) => (
            <Badge key={t.tagId} className="bg-muted text-muted-foreground">
              #{t.name}
            </Badge>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1">
        <Button size="sm" variant="ghost" onClick={() => toggle('space')}>
          <FolderPlus className="size-4" /> Gán Space
        </Button>
        <Button size="sm" variant="ghost" onClick={() => toggle('tag')}>
          <TagIcon className="size-4" /> Thêm Tag
        </Button>
        <Button size="sm" variant="ghost" onClick={() => toggle('type')}>
          <Shuffle className="size-4" /> Chuyển type
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => setStatus.mutate({ id: item.id, status: 'ARCHIVED' })}
        >
          <Archive className="size-4" /> Lưu trữ
        </Button>
        <Button size="sm" variant="ghost" onClick={onDelete}>
          <Trash2 className="size-4" /> Xóa
        </Button>

        <div className="ml-auto flex gap-1">
          {/* Giữ nguyên: item vẫn ở Hộp thư (F3: không ép Inbox Zero). */}
          <Button size="sm" variant="ghost" onClick={() => toast('Vẫn ở Hộp thư')}>
            Giữ nguyên
          </Button>
          {/* Xong với cái này → FILED */}
          <Button
            size="sm"
            onClick={() => setStatus.mutate({ id: item.id, status: 'FILED' })}
          >
            Xong với cái này
          </Button>
        </div>
      </div>

      {/* Panel mở inline (không portal → tin cậy) */}
      {panel === 'space' && (
        <div className="flex flex-wrap gap-1 rounded-lg border border-border p-2">
          {spaces.length === 0 ? (
            <span className="text-xs text-muted-foreground">Chưa có Space</span>
          ) : (
            spaces.map((sp) => (
              <Button
                key={sp.id}
                size="sm"
                variant="outline"
                onClick={() =>
                  assignSpace.mutate(
                    { itemId: item.id, spaceId: sp.id },
                    { onError: () => toast('Space không tồn tại, đã làm mới.') },
                  )
                }
              >
                {sp.name}
              </Button>
            ))
          )}
        </div>
      )}

      {panel === 'tag' && (
        <div className="flex gap-2 rounded-lg border border-border p-2">
          <Input
            value={tagText}
            autoFocus
            placeholder="tên tag"
            onChange={(e) => setTagText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onAddTag();
              }
            }}
          />
          <Button size="sm" onClick={onAddTag} disabled={!tagText.trim()}>
            Thêm
          </Button>
        </div>
      )}

      {panel === 'type' && (
        <div className="rounded-lg border border-border p-2">
          <TypeSwitcher
            itemId={item.id}
            currentType={item.type as ItemType}
            onChanged={() => {
              qc.invalidateQueries({ queryKey: INBOX_KEY });
              setPanel(null);
            }}
          />
        </div>
      )}
    </div>
  );
}
