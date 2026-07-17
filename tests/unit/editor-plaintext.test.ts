import { describe, it, expect } from 'vitest';
import type { JSONContent } from '@tiptap/core';
import { getPlainText } from '@/lib/editor/plainText';

// F4 acceptance: plainText luôn khớp text phẳng của content (parse JSON → getText === plainText).
describe('getPlainText', () => {
  // Block phẳng → separator xác định (\n\n giữa mỗi block đỉnh).
  const doc: JSONContent = {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Tiêu đề' }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'Đoạn văn' }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'Đoạn hai' }] },
    ],
  };

  it('trích text phẳng theo thứ tự, ngăn cách \\n\\n', () => {
    expect(getPlainText(doc)).toBe('Tiêu đề\n\nĐoạn văn\n\nĐoạn hai');
  });

  it('trích được text trong list lồng nhau', () => {
    const withList: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'bulletList',
          content: [
            { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Mục A' }] }] },
            { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Mục B' }] }] },
          ],
        },
      ],
    };
    const text = getPlainText(withList);
    expect(text).toContain('Mục A');
    expect(text).toContain('Mục B');
  });

  it('nhận string JSON đã stringify (Item.content) và cho kết quả y hệt object', () => {
    expect(getPlainText(JSON.stringify(doc))).toBe(getPlainText(doc));
  });

  it('doc rỗng → chuỗi rỗng', () => {
    expect(getPlainText({ type: 'doc', content: [] })).toBe('');
    expect(getPlainText('')).toBe('');
  });

  it('string không phải JSON (nội dung M3 cũ) → trả nguyên văn plain text', () => {
    expect(getPlainText('ghi chú thô trước M5')).toBe('ghi chú thô trước M5');
  });

  it('bỏ qua input không phải doc hợp lệ', () => {
    expect(getPlainText('{"foo":1}')).toBe('');
  });
});
