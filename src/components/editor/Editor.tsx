'use client';

import { useEditor, EditorContent } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import type { JSONContent } from '@tiptap/core';
import { Bold, Italic, Strikethrough, Code, Link as LinkIcon } from 'lucide-react';
import { useMemo } from 'react';
import { cn } from '@/lib/utils';
import { editorExtensions } from '@/lib/editor/extensions';
import { createWikiLink } from '@/lib/editor/wikiLink';

type EditorProps = {
  content: string; // Item.content: Tiptap JSON stringify (hoặc plain text M3 cũ)
  onChange?: (contentJson: string, plainText: string) => void;
  editable?: boolean;
  enableWikiLink?: boolean; // M5b: bật gợi ý '[[' (chỉ ở editor tương tác)
  onWikiSelect?: (targetId: string) => void; // gọi khi chọn 1 mục → tạo liên kết
};

// Editor Tiptap của F4. content JSON ↔ plainText đồng bộ qua onUpdate; bubble menu nổi khi bôi đen.
export function Editor({
  content,
  onChange,
  editable = true,
  enableWikiLink = false,
  onWikiSelect,
}: EditorProps) {
  // Chỉ thêm wikiLink khi bật; giữ nguyên editorExtensions dùng chung (node-safe).
  const extensions = useMemo(
    () =>
      enableWikiLink
        ? [...editorExtensions, createWikiLink({ onSelect: onWikiSelect })]
        : editorExtensions,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enableWikiLink],
  );

  const editor = useEditor({
    extensions,
    content: parseContent(content),
    editable,
    immediatelyRender: false, // SSR Next: tránh hydration mismatch
    editorProps: {
      attributes: { class: 'prose-editor focus:outline-none' },
    },
    onUpdate: ({ editor }) => {
      onChange?.(
        JSON.stringify(editor.getJSON()),
        editor.getText({ blockSeparator: '\n\n' }),
      );
    },
  });

  if (!editor) return null;

  return (
    <div className="font-heading mx-auto w-full max-w-[720px] text-base leading-[1.7]">
      <BubbleMenu
        editor={editor}
        className="flex items-center gap-0.5 rounded-lg border border-border bg-surface p-1 shadow-md"
      >
        <MarkButton editor={editor} mark="bold" label="Đậm"><Bold className="size-4" /></MarkButton>
        <MarkButton editor={editor} mark="italic" label="Nghiêng"><Italic className="size-4" /></MarkButton>
        <MarkButton editor={editor} mark="strike" label="Gạch ngang"><Strikethrough className="size-4" /></MarkButton>
        <MarkButton editor={editor} mark="code" label="Mã"><Code className="size-4" /></MarkButton>
        <button
          type="button"
          aria-label="Liên kết"
          onClick={() => setLink(editor)}
          className="rounded p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <LinkIcon className="size-4" />
        </button>
      </BubbleMenu>
      <EditorContent editor={editor} />
    </div>
  );
}

type TiptapEditor = NonNullable<ReturnType<typeof useEditor>>;

function MarkButton({
  editor,
  mark,
  label,
  children,
}: {
  editor: TiptapEditor;
  mark: 'bold' | 'italic' | 'strike' | 'code';
  label: string;
  children: React.ReactNode;
}) {
  const active = editor.isActive(mark);
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={() => editor.chain().focus().toggleMark(mark).run()}
      className={cn(
        'rounded p-1.5 transition-colors',
        active ? 'bg-accent/15 text-accent' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
      )}
    >
      {children}
    </button>
  );
}

function setLink(editor: TiptapEditor) {
  const prev = editor.getAttributes('link').href as string | undefined;
  const url = window.prompt('Địa chỉ liên kết:', prev ?? '');
  if (url === null) return; // hủy
  if (url === '') {
    editor.chain().focus().extendMarkRange('link').unsetLink().run();
    return;
  }
  editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
}

function parseContent(raw: string): JSONContent | string {
  const t = raw.trim();
  if (!t) return '';
  try {
    const j = JSON.parse(t) as JSONContent;
    if (j && j.type === 'doc') return j;
  } catch {
    // không phải JSON → nội dung plain text cũ (M3)
  }
  return raw;
}
