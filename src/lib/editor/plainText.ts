import { generateText, type JSONContent } from '@tiptap/core';
import { editorExtensions } from './extensions';

// blockSeparator khớp editor.getText() → plainText (FTS) luôn bằng getText nội dung.
const BLOCK_SEPARATOR = '\n\n';

// Sinh plainText phẳng từ Tiptap JSON. Nhận object JSON hoặc string đã stringify.
// String không phải JSON (nội dung M3 cũ) coi là plain text → trả nguyên văn.
export function getPlainText(content: JSONContent | string): string {
  if (typeof content === 'string') {
    const trimmed = content.trim();
    if (!trimmed) return '';
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return trimmed; // legacy plain text (trước M5)
    }
    return docToText(parsed);
  }
  return docToText(content);
}

function docToText(doc: unknown): string {
  if (!doc || typeof doc !== 'object' || (doc as { type?: string }).type !== 'doc') {
    return '';
  }
  return generateText(doc as JSONContent, editorExtensions, {
    blockSeparator: BLOCK_SEPARATOR,
  });
}
