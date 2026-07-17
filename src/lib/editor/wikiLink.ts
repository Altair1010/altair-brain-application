'use client';

import { Extension } from '@tiptap/core';
import Suggestion, { type SuggestionOptions } from '@tiptap/suggestion';
import { searchItemsAction } from '@/lib/actions/item';

type WikiItem = { id: string; title: string; type: string };

// Extension '[[' (M5b). KHÔNG động vào extensions.ts dùng chung (node-safe getPlainText).
// Render popup: <div> phẳng, absolute, các <button> bấm được (KHÔNG tippy/portal → Playwright drive được).
// command: xoá '[[query', chèn plain title (giữ plainText === getText), rồi fire onSelect(id).
export function createWikiLink({ onSelect }: { onSelect?: (targetId: string) => void }) {
  return Extension.create({
    name: 'wikiLink',

    addProseMirrorPlugins() {
      const options: SuggestionOptions<WikiItem, WikiItem> = {
        editor: this.editor,
        char: '[[',
        items: async ({ query }) => searchItemsAction({ q: query }),
        command: ({ editor, range, props }) => {
          editor
            .chain()
            .focus()
            .deleteRange(range)
            .insertContent(props.title)
            .run();
          onSelect?.(props.id);
        },
        render: () => {
          let box: HTMLDivElement | null = null;
          let current: WikiItem[] = [];
          let cmd: ((item: WikiItem) => void) | null = null;

          function position(rect: DOMRect | null) {
            if (!box || !rect) return;
            box.style.left = `${rect.left}px`;
            box.style.top = `${rect.bottom + 4}px`;
          }

          function paint() {
            if (!box) return;
            box.innerHTML = '';
            if (current.length === 0) {
              const empty = document.createElement('div');
              empty.className = 'px-2 py-1 text-sm text-muted-foreground';
              empty.textContent = 'Không có mục';
              box.appendChild(empty);
              return;
            }
            current.forEach((item) => {
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.dataset.testid = 'wiki-option';
              btn.className =
                'block w-full truncate px-2 py-1 text-left text-sm hover:bg-muted';
              btn.textContent = item.title || '(không tiêu đề)';
              btn.addEventListener('mousedown', (e) => {
                e.preventDefault();
                cmd?.(item);
              });
              box!.appendChild(btn);
            });
          }

          return {
            onStart: (props) => {
              box = document.createElement('div');
              box.className =
                'absolute z-50 max-h-64 w-64 overflow-y-auto rounded-lg border border-border bg-surface p-1 shadow-md';
              box.style.position = 'absolute';
              document.body.appendChild(box);
              current = props.items;
              cmd = props.command;
              paint();
              position(props.clientRect?.() ?? null);
            },
            onUpdate: (props) => {
              current = props.items;
              cmd = props.command;
              paint();
              position(props.clientRect?.() ?? null);
            },
            onKeyDown: (props) => {
              if (props.event.key === 'Enter' && current[0] && cmd) {
                cmd(current[0]);
                return true;
              }
              if (props.event.key === 'Escape') {
                box?.remove();
                box = null;
                return true;
              }
              return false;
            },
            onExit: () => {
              box?.remove();
              box = null;
            },
          };
        },
      };

      return [Suggestion(options)];
    },
  });
}
