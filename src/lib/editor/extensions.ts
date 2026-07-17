import StarterKit from '@tiptap/starter-kit';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table';
import Image from '@tiptap/extension-image';
import type { Extensions } from '@tiptap/core';

// Bộ extension DUY NHẤT cho editor (F4). Editor UI và getPlainText() (server/test)
// đọc chung mảng này → schema không lệch → plainText luôn khớp getText().
// StarterKit v3 đã gồm: heading, bullet/ordered list, quote, code block, hr, link, underline, undoRedo.
// Không import @tiptap/react ở đây (giữ node-safe cho vitest).
export const editorExtensions: Extensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] }, // spec F4: h1–h3
  }),
  TaskList,
  TaskItem.configure({ nested: true }),
  Table.configure({ resizable: false }),
  TableRow,
  TableHeader,
  TableCell,
  Image,
];
