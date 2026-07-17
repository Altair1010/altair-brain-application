'use client';

import { useRef, useState } from 'react';
import { TagChip } from '@/components/item/TagChip';
import { useTags } from '@/lib/hooks/useLibrary';
import { useAddTag } from '@/lib/hooks/useInbox';
import { useRemoveTag } from '@/lib/hooks/useSpaces';

const MAX_TAG_LENGTH = 32;

type AssignedTag = { tagId: string; tag: { id: string; name: string } };

type TagSelectorProps = {
  itemId: string;
  assigned: AssignedTag[];
};

export function TagSelector({ itemId, assigned }: TagSelectorProps) {
  const [input, setInput] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const tagsQuery = useTags();
  const addTag = useAddTag();
  const removeTag = useRemoveTag();

  const assignedIds = new Set(assigned.map((a) => a.tagId));
  const normalized = input.trim().toLowerCase().slice(0, MAX_TAG_LENGTH);
  const suggestions = (tagsQuery.data ?? []).filter(
    (t) => !assignedIds.has(t.id) && t.name.includes(normalized),
  );

  function submit(name: string) {
    const trimmed = name.trim().slice(0, MAX_TAG_LENGTH);
    if (!trimmed) return;
    addTag.mutate({ itemId, name: trimmed });
    setInput('');
    setShowSuggestions(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {assigned.map((a) => (
        <TagChip
          key={a.tagId}
          name={a.tag.name}
          onRemove={() => removeTag.mutate({ itemId, tagId: a.tagId })}
        />
      ))}

      <div className="relative">
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setShowSuggestions(true);
          }}
          onFocus={() => setShowSuggestions(true)}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              submit(input);
            }
          }}
          placeholder="+ Thêm thẻ"
          maxLength={MAX_TAG_LENGTH}
          className="w-24 rounded border-0 bg-transparent px-1 py-0.5 text-xs text-muted-foreground placeholder:text-muted-foreground/60 focus:outline-none focus:ring-1 focus:ring-border"
        />
        {showSuggestions && suggestions.length > 0 && (
          <div className="absolute left-0 top-full z-10 mt-1 flex flex-col gap-0.5 rounded-md border border-border bg-card p-1 shadow-md">
            {suggestions.slice(0, 8).map((t) => (
              <button
                key={t.id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  submit(t.name);
                }}
                className="rounded px-2 py-1 text-left text-xs hover:bg-muted"
              >
                #{t.name}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
