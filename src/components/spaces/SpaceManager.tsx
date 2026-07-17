'use client';

import { useState } from 'react';
import { SpaceChip } from '@/components/item/SpaceChip';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/state/EmptyState';
import { LoadingState } from '@/components/state/LoadingState';
import { ErrorState } from '@/components/state/ErrorState';
import { useSpaces } from '@/lib/hooks/useInbox';
import { useCreateSpace, useUpdateSpace, useDeleteSpace } from '@/lib/hooks/useSpaces';

const PRESET_COLORS = [
  '#8A7BE0', '#E07B7B', '#7BE0A0', '#E0C77B',
  '#7BB8E0', '#E07BCE', '#A0E07B', '#E09B7B',
];

export function SpaceManager() {
  const { data: spaces, isPending, isError, refetch } = useSpaces();
  const createSpace = useCreateSpace();
  const updateSpace = useUpdateSpace();
  const deleteSpace = useDeleteSpace();

  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(PRESET_COLORS[0]!);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  if (isPending) return <LoadingState rows={4} />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    createSpace.mutate(
      { name: newName.trim(), color: newColor },
      {
        onSuccess: () => {
          setNewName('');
          setNewColor(PRESET_COLORS[0]!);
        },
      },
    );
  }

  function startEdit(id: string, name: string) {
    setEditingId(id);
    setEditName(name);
  }

  function commitEdit(id: string) {
    if (editName.trim()) {
      updateSpace.mutate({ id, patch: { name: editName.trim() } });
    }
    setEditingId(null);
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      <form onSubmit={handleCreate} className="flex items-center gap-2">
        <Input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Tên không gian mới…"
          className="max-w-xs"
        />
        <div className="flex gap-1">
          {PRESET_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setNewColor(c)}
              className="size-5 rounded-full ring-offset-1 transition-transform hover:scale-110"
              style={{
                backgroundColor: c,
                outline: c === newColor ? '2px solid white' : 'none',
                outlineOffset: '1px',
              }}
              aria-label={c}
            />
          ))}
        </div>
        <Button type="submit" disabled={!newName.trim() || createSpace.isPending}>
          Tạo
        </Button>
      </form>

      {spaces.length === 0 ? (
        <EmptyState message="Chưa có không gian nào." />
      ) : (
        <ul className="flex flex-col gap-2">
          {spaces.map((s) => (
            <li
              key={s.id}
              className="flex items-center gap-3 rounded-lg border border-border px-4 py-3"
            >
              {editingId === s.id ? (
                <input
                  autoFocus
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onBlur={() => commitEdit(s.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') commitEdit(s.id);
                    if (e.key === 'Escape') setEditingId(null);
                  }}
                  className="flex-1 bg-transparent text-sm focus:outline-none"
                />
              ) : (
                <>
                  <SpaceChip name={s.name} color={s.color} />
                  <button
                    type="button"
                    onClick={() => startEdit(s.id, s.name)}
                    className="ml-2 text-xs text-muted-foreground hover:text-foreground"
                  >
                    Đổi tên
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`Xóa không gian "${s.name}"? Các mục không bị xóa.`)) {
                        deleteSpace.mutate(s.id);
                      }
                    }}
                    className="ml-auto text-xs text-destructive hover:opacity-70"
                  >
                    Xóa
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
